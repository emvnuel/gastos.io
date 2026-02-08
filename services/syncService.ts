/**
 * Google Drive Sync Service
 * Sincronização do banco SQLite com Google Drive (pasta visível "Gastos.io")
 */

import { exportDatabase, importDatabase, isDatabaseEmpty } from './databaseService';

// ============================================================
// TYPES
// ============================================================

export type SyncStatus = 
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'syncing'
  | 'conflict'
  | 'error'
  | 'success';

export interface SyncState {
  status: SyncStatus;
  lastSyncAt: string | null;
  lastError: string | null;
  userEmail: string | null;
}

interface SyncMetadata {
  lastSyncAt: string | null;
  lastSyncHash: string | null;
  lastRemoteModifiedTime: string | null;
}

interface DriveFile {
  id: string;
  name: string;
  modifiedTime: string;
}

// ============================================================
// CONSTANTS
// ============================================================

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
const SCOPES = 'https://www.googleapis.com/auth/drive.file';
const FOLDER_NAME = 'Gastos.io';
const BACKUP_FILENAME = 'gastos-io-backup.db';
const SYNC_METADATA_KEY = 'gastos_io_sync_metadata';
const TOKEN_STORAGE_KEY = 'gastos_io_google_token';

// ============================================================
// STATE
// ============================================================

let tokenClient: google.accounts.oauth2.TokenClient | null = null;
let accessToken: string | null = null;

// ============================================================
// TOKEN PERSISTENCE
// ============================================================

interface StoredToken {
  token: string;
  expiresAt: number;
  email?: string;
}

/**
 * Salva token no localStorage com timestamp de expiração
 */
const saveToken = (token: string, expiresIn: number, email?: string): void => {
  const expiresAt = Date.now() + (expiresIn * 1000);
  const stored: StoredToken = { token, expiresAt, email };
  localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(stored));
  accessToken = token;
};

/**
 * Restaura token do localStorage se ainda for válido
 */
const restoreToken = (): StoredToken | null => {
  try {
    const stored = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!stored) return null;
    
    const parsed: StoredToken = JSON.parse(stored);
    
    // Verifica se expirou (com margem de 5 min)
    if (Date.now() > parsed.expiresAt - 300000) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      return null;
    }
    
    accessToken = parsed.token;
    return parsed;
  } catch {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    return null;
  }
};

/**
 * Limpa token do localStorage
 */
const clearToken = (): void => {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  accessToken = null;
};

/**
 * Inicializa sessão restaurando token salvo
 */
export const initSession = (): { connected: boolean; email?: string } => {
  const stored = restoreToken();
  if (stored) {
    return { connected: true, email: stored.email };
  }
  return { connected: false };
};

// ============================================================
// HELPERS
// ============================================================

/**
 * Gera hash SHA-256 do array de bytes
 */
const generateHash = async (data: Uint8Array): Promise<string> => {
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

/**
 * Lê metadados de sync do localStorage
 */
const getSyncMetadata = (): SyncMetadata => {
  try {
    const stored = localStorage.getItem(SYNC_METADATA_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.error('Erro ao ler metadados de sync:', e);
  }
  return {
    lastSyncAt: null,
    lastSyncHash: null,
    lastRemoteModifiedTime: null,
  };
};

/**
 * Salva metadados de sync no localStorage
 */
const saveSyncMetadata = (metadata: Partial<SyncMetadata>): void => {
  const current = getSyncMetadata();
  const updated = { ...current, ...metadata };
  localStorage.setItem(SYNC_METADATA_KEY, JSON.stringify(updated));
};

// ============================================================
// GOOGLE IDENTITY SERVICES (GIS)
// ============================================================

/**
 * Verifica se o GIS está carregado
 */
const isGisLoaded = (): boolean => {
  return typeof google !== 'undefined' && google.accounts?.oauth2 !== undefined;
};

/**
 * Aguarda o GIS carregar (máx 10s)
 */
const waitForGis = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (isGisLoaded()) {
      resolve();
      return;
    }
    
    let attempts = 0;
    const interval = setInterval(() => {
      attempts++;
      if (isGisLoaded()) {
        clearInterval(interval);
        resolve();
      } else if (attempts > 100) {
        clearInterval(interval);
        reject(new Error('Google Identity Services não carregou'));
      }
    }, 100);
  });
};

/**
 * Inicializa o token client
 */
const initTokenClient = async (): Promise<void> => {
  if (!CLIENT_ID) {
    throw new Error('VITE_GOOGLE_CLIENT_ID não configurado');
  }
  
  await waitForGis();
  
  tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: SCOPES,
    callback: () => {}, // será sobrescrito
  });
};

/**
 * Solicita access token (abre popup de login)
 */
export const requestAccessToken = (): Promise<string> => {
  return new Promise(async (resolve, reject) => {
    try {
      if (!tokenClient) {
        await initTokenClient();
      }
      
      tokenClient!.callback = async (response) => {
        if (response.error) {
          reject(new Error(response.error));
          return;
        }
        
        // Salva token com expiração
        const email = await getUserEmailInternal(response.access_token);
        saveToken(response.access_token, response.expires_in, email || undefined);
        
        resolve(response.access_token);
      };
      
      tokenClient!.requestAccessToken({ prompt: 'consent' });
    } catch (error) {
      reject(error);
    }
  });
};

/**
 * Busca email do usuário (versão interna que aceita token)
 */
const getUserEmailInternal = async (token: string): Promise<string | null> => {
  try {
    const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
    });
    
    if (!response.ok) return null;
    
    const data = await response.json();
    return data.email || null;
  } catch {
    return null;
  }
};

/**
 * Verifica se já está conectado
 */
export const isConnected = (): boolean => {
  return accessToken !== null;
};

/**
 * Desconecta (revoga token e limpa localStorage)
 */
export const disconnect = (): void => {
  if (accessToken) {
    google.accounts.oauth2.revoke(accessToken, () => {
      console.log('Token revogado');
    });
  }
  clearToken();
};

/**
 * Obtém email do usuário conectado
 */
export const getUserEmail = async (): Promise<string | null> => {
  if (!accessToken) return null;
  
  try {
    const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    
    if (!response.ok) return null;
    
    const data = await response.json();
    return data.email || null;
  } catch {
    return null;
  }
};

// ============================================================
// GOOGLE DRIVE API
// ============================================================

/**
 * Busca ou cria a pasta "Gastos.io"
 */
const getOrCreateFolder = async (): Promise<string> => {
  // Buscar pasta existente
  const searchUrl = new URL('https://www.googleapis.com/drive/v3/files');
  searchUrl.searchParams.set('q', `name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  searchUrl.searchParams.set('fields', 'files(id,name)');
  
  const searchResponse = await fetch(searchUrl.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  
  if (!searchResponse.ok) {
    throw new Error('Erro ao buscar pasta no Drive');
  }
  
  const searchData = await searchResponse.json();
  
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }
  
  // Criar pasta
  const createResponse = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  
  if (!createResponse.ok) {
    throw new Error('Erro ao criar pasta no Drive');
  }
  
  const createData = await createResponse.json();
  return createData.id;
};

/**
 * Busca arquivo de backup na pasta
 */
const findBackupFile = async (folderId: string): Promise<DriveFile | null> => {
  const searchUrl = new URL('https://www.googleapis.com/drive/v3/files');
  searchUrl.searchParams.set('q', `name='${BACKUP_FILENAME}' and '${folderId}' in parents and trashed=false`);
  searchUrl.searchParams.set('fields', 'files(id,name,modifiedTime)');
  
  const response = await fetch(searchUrl.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  
  if (!response.ok) {
    throw new Error('Erro ao buscar arquivo de backup');
  }
  
  const data = await response.json();
  
  if (data.files && data.files.length > 0) {
    return data.files[0];
  }
  
  return null;
};

/**
 * Faz upload do backup para o Drive
 */
const uploadBackup = async (folderId: string, data: Uint8Array, existingFileId?: string): Promise<DriveFile> => {
  const metadata = {
    name: BACKUP_FILENAME,
    mimeType: 'application/x-sqlite3',
    ...(existingFileId ? {} : { parents: [folderId] }),
  };
  
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', new Blob([data], { type: 'application/x-sqlite3' }));
  
  const url = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart&fields=id,name,modifiedTime`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime';
  
  const response = await fetch(url, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
  });
  
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Erro ao fazer upload: ${errorText}`);
  }
  
  return response.json();
};

/**
 * Baixa o arquivo de backup do Drive
 */
const downloadBackup = async (fileId: string): Promise<Uint8Array> => {
  const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  
  if (!response.ok) {
    throw new Error('Erro ao baixar backup');
  }
  
  const buffer = await response.arrayBuffer();
  return new Uint8Array(buffer);
};

// ============================================================
// SYNC OPERATIONS
// ============================================================

export interface SyncResult {
  action: 'uploaded' | 'downloaded' | 'no_change' | 'conflict';
  message: string;
}

/**
 * Sincronização ao abrir o app
 * Retorna o resultado e se há conflito, para que o UI possa tratar
 */
export const syncOnStartup = async (): Promise<SyncResult> => {
  if (!accessToken) {
    throw new Error('Não conectado ao Google');
  }
  
  // 0. Verificar se banco local está vazio
  const localEmpty = await isDatabaseEmpty();
  
  // 1. Exportar DB local e gerar hash
  const localData = await exportDatabase();
  const localHash = await generateHash(localData);
  
  // 2. Buscar pasta e arquivo remoto
  const folderId = await getOrCreateFolder();
  const remoteFile = await findBackupFile(folderId);
  
  // 3. Obter metadados locais
  const metadata = getSyncMetadata();
  
  // 4. Se banco local está vazio e existe backup remoto, baixar automaticamente
  if (localEmpty && remoteFile) {
    const remoteData = await downloadBackup(remoteFile.id);
    await importDatabase(remoteData);
    
    const newHash = await generateHash(remoteData);
    saveSyncMetadata({
      lastSyncAt: new Date().toISOString(),
      lastSyncHash: newHash,
      lastRemoteModifiedTime: remoteFile.modifiedTime,
    });
    
    return { action: 'downloaded', message: 'Dados restaurados da nuvem (banco local vazio).' };
  }
  
  // 5. Lógica de sync normal
  if (!remoteFile) {
    // Primeira vez: fazer upload
    const uploaded = await uploadBackup(folderId, localData);
    saveSyncMetadata({
      lastSyncAt: new Date().toISOString(),
      lastSyncHash: localHash,
      lastRemoteModifiedTime: uploaded.modifiedTime,
    });
    return { action: 'uploaded', message: 'Backup inicial enviado para o Drive.' };
  }
  
  const remoteModifiedTime = new Date(remoteFile.modifiedTime).getTime();
  const lastKnownRemoteTime = metadata.lastRemoteModifiedTime 
    ? new Date(metadata.lastRemoteModifiedTime).getTime() 
    : 0;
  
  const localChanged = localHash !== metadata.lastSyncHash;
  const remoteChanged = remoteModifiedTime > lastKnownRemoteTime;
  
  if (localChanged && remoteChanged) {
    // Conflito: ambos mudaram
    return { 
      action: 'conflict', 
      message: 'Há alterações locais e remotas. O que deseja fazer?' 
    };
  }
  
  if (remoteChanged && !localChanged) {
    // Remoto mais novo, local não mudou: baixar
    const remoteData = await downloadBackup(remoteFile.id);
    await importDatabase(remoteData);
    
    const newHash = await generateHash(remoteData);
    saveSyncMetadata({
      lastSyncAt: new Date().toISOString(),
      lastSyncHash: newHash,
      lastRemoteModifiedTime: remoteFile.modifiedTime,
    });
    
    return { action: 'downloaded', message: 'Dados restaurados da nuvem.' };
  }
  
  if (localChanged && !remoteChanged) {
    // Local mudou, remoto não: upload
    const uploaded = await uploadBackup(folderId, localData, remoteFile.id);
    saveSyncMetadata({
      lastSyncAt: new Date().toISOString(),
      lastSyncHash: localHash,
      lastRemoteModifiedTime: uploaded.modifiedTime,
    });
    
    return { action: 'uploaded', message: 'Backup enviado para o Drive.' };
  }
  
  // Nenhum mudou
  return { action: 'no_change', message: 'Tudo sincronizado.' };
};

/**
 * Força upload do backup (ignora conflito)
 */
export const forceUpload = async (): Promise<void> => {
  if (!accessToken) {
    throw new Error('Não conectado ao Google');
  }
  
  const localData = await exportDatabase();
  const localHash = await generateHash(localData);
  
  const folderId = await getOrCreateFolder();
  const remoteFile = await findBackupFile(folderId);
  
  const uploaded = await uploadBackup(folderId, localData, remoteFile?.id);
  
  saveSyncMetadata({
    lastSyncAt: new Date().toISOString(),
    lastSyncHash: localHash,
    lastRemoteModifiedTime: uploaded.modifiedTime,
  });
};

/**
 * Força download do backup (ignora conflito)
 */
export const forceDownload = async (): Promise<void> => {
  if (!accessToken) {
    throw new Error('Não conectado ao Google');
  }
  
  const folderId = await getOrCreateFolder();
  const remoteFile = await findBackupFile(folderId);
  
  if (!remoteFile) {
    throw new Error('Nenhum backup encontrado no Drive');
  }
  
  const remoteData = await downloadBackup(remoteFile.id);
  await importDatabase(remoteData);
  
  const newHash = await generateHash(remoteData);
  saveSyncMetadata({
    lastSyncAt: new Date().toISOString(),
    lastSyncHash: newHash,
    lastRemoteModifiedTime: remoteFile.modifiedTime,
  });
};

/**
 * Retorna a data da última sincronização
 */
export const getLastSyncAt = (): string | null => {
  return getSyncMetadata().lastSyncAt;
};
