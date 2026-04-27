import { WEBUI_API_BASE_URL } from '$lib/constants';
import { get } from 'svelte/store';
import { authToken } from '$lib/stores';

// Types
export interface UploadedFile {
  id: number;
  file_name: string;
  original_name: string;
  file_size: number;
  file_type: string;
  upload_status: string;
  created_at: string;
  updated_at: string;
  docling_json?: any;
  other_info?: any;
  reviewed?: boolean;
}

export interface FileUploadResponse {
  success?: UploadedFile[];
  errors?: string[];
  message?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  docling_json?: any; // For backward compatibility with existing code
}

// Helper function to get auth headers
function getAuthHeaders() {
  const token = get(authToken);
  return {
    'Authorization': token ? `Bearer ${token}` : '',
    'Content-Type': 'application/json',
  };
}

// File validation functions

// Dangerous extensions that should NEVER appear in a filename
const DANGEROUS_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'com', 'pif', 'scr', 'vbs', 'js', 'jar',
  'sh', 'bash', 'zsh', 'php', 'php3', 'php4', 'php5', 'phtml',
  'asp', 'aspx', 'jsp', 'jspx', 'py', 'pyc', 'rb', 'pl', 'cgi',
  'dll', 'so', 'dylib', 'app', 'deb', 'rpm', 'dmg', 'pkg', 'iso'
]);

export function validateFileType(file: File): { valid: boolean; error?: string } {
  // 1. Check MIME type allow-list
  const allowedMimeTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // docx
    'application/msword', // doc
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // xlsx
    'application/vnd.ms-excel', // xls
    'text/csv',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation', // pptx
    'application/vnd.ms-powerpoint', // ppt
    'text/plain',
    'text/csv',
    'text/html',
    'text/markdown',
    'image/png',
    'image/jpeg',
    'image/tiff'
  ];
  
  if (!allowedMimeTypes.includes(file.type)) {
    return {
      valid: false,
      error: `Unsupported file type: ${file.type || 'unknown'}. Please upload PDF, Word, Excel, or image files.`
    };
  }

  // 2. Check final extension allow-list
  const allowedExtensions = new Set([
    'pdf', 'docx', 'doc', 'xlsx', 'xls', 'csv', 'pptx', 'ppt',
    'txt', 'html', 'md', 'png', 'jpg', 'jpeg', 'tif', 'tiff'
  ]);
  
  const fileName = file.name.toLowerCase();
  if (!fileName.includes('.')) {
    return { valid: false, error: 'File must have an extension.' };
  }
  
  const finalExt = fileName.split('.').pop() || '';
  if (!allowedExtensions.has(finalExt)) {
    return {
      valid: false,
      error: `Unsupported file extension: .${finalExt}`
    };
  }

  // 3. Double extension detection — check all intermediate parts
  // Example: "file.php.pdf" → parts = ['file', 'php', 'pdf']
  const parts = fileName.split('.');
  if (parts.length > 2) {
    // Check all parts except the first (filename) and last (final extension)
    for (let i = 1; i < parts.length - 1; i++) {
      if (DANGEROUS_EXTENSIONS.has(parts[i])) {
        return {
          valid: false,
          error: `Dangerous double extension detected: ".${parts[i]}" is not allowed in filenames. Please rename your file.`
        };
      }
    }
  }

  return { valid: true };
}

export function validateFileSize(file: File, maxSizeMB: number = 50): boolean {
  return file.size <= maxSizeMB * 1024 * 1024;
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// API Functions with multiple signatures for backward compatibility
export async function getFiles(): Promise<ApiResponse<UploadedFile[]>>;
export async function getFiles(token: string): Promise<UploadedFile[]>;
export async function getFiles(token?: string): Promise<ApiResponse<UploadedFile[]> | UploadedFile[]> {
  try {
    const headers = token ? 
      { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } :
      getAuthHeaders();

    const response = await fetch(`${WEBUI_API_BASE_URL}/upload/`, {
      headers,
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    const files = data.results || data;

    // Return format based on whether token was passed (backward compatibility)
    if (token) {
      return files;
    }

    return {
      success: true,
      data: files
    };
  } catch (error) {
    console.error('Error fetching files:', error);
    
    if (token) {
      throw error; // For old signature, throw error
    }
    
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch files'
    };
  }
}

// Upload files with multiple signatures
export async function uploadFiles(files: File[], otherInfo?: any, onProgress?: (progress: any) => void): Promise<FileUploadResponse>;
export async function uploadFiles(token: string, files: File[]): Promise<FileUploadResponse>;
export async function uploadFiles(
  tokenOrFiles: string | File[],
  filesOrOtherInfo?: File[] | any,
  onProgress?: (progress: any) => void
): Promise<FileUploadResponse> {
  try {
    let files: File[];
    let otherInfo: any = {};
    let token: string | null = null;

    // Handle different signatures
    if (typeof tokenOrFiles === 'string') {
      // uploadFiles(token, files) signature
      token = tokenOrFiles;
      files = filesOrOtherInfo as File[];
    } else {
      // uploadFiles(files, otherInfo, onProgress) signature
      files = tokenOrFiles;
      otherInfo = filesOrOtherInfo || {};
    }

    const formData = new FormData();
    
    files.forEach((file, index) => {
      formData.append('file', file);
    });
    
    if (otherInfo && Object.keys(otherInfo).length > 0) {
      formData.append('other_info', JSON.stringify(otherInfo));
    }

    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    } else {
      const authTokenValue = get(authToken);
      if (authTokenValue) {
        headers['Authorization'] = `Bearer ${authTokenValue}`;
      }
    }

    const response = await fetch(`${WEBUI_API_BASE_URL}/upload/`, {
      method: 'POST',
      headers,
      body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        errors: [data.detail || data.message || 'Upload failed'],
        message: 'Upload failed'
      };
    }

    return {
      success: Array.isArray(data) ? data : [data],
      message: 'Files uploaded successfully'
    };
  } catch (error) {
    console.error('Error uploading files:', error);
    return {
      errors: [error instanceof Error ? error.message : 'Upload failed'],
      message: 'Upload failed'
    };
  }
}

// Get docling JSON with multiple signatures
export async function getDoclingJson(fileId: string | number): Promise<ApiResponse<any>>;
export async function getDoclingJson(token: string, fileId: string | number): Promise<ApiResponse<any>>;
export async function getDoclingJson(
  tokenOrFileId: string | number, 
  fileId?: string | number
): Promise<ApiResponse<any>> {
  try {
    let actualFileId: string | number;
    let headers: Record<string, string>;

    if (fileId !== undefined) {
      // getDoclingJson(token, fileId) signature
      const token = tokenOrFileId as string;
      actualFileId = fileId;
      headers = {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      };
    } else {
      // getDoclingJson(fileId) signature
      actualFileId = tokenOrFileId;
      headers = getAuthHeaders();
    }

    const response = await fetch(`${WEBUI_API_BASE_URL}/files/${actualFileId}/docling-json/`, {
      headers,
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return {
      success: true,
      data,
      docling_json: data // For backward compatibility
    };
  } catch (error) {
    console.error('Error fetching docling data:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch document data'
    };
  }
}

// Approve file with multiple signatures
export async function approveFile(fileId: string | number): Promise<ApiResponse<any>>;
export async function approveFile(token: string, fileId: string | number): Promise<ApiResponse<any>>;
export async function approveFile(
  tokenOrFileId: string | number,
  fileId?: string | number
): Promise<ApiResponse<any>> {
  try {
    let actualFileId: string | number;
    let headers: Record<string, string>;

    if (fileId !== undefined) {
      // approveFile(token, fileId) signature
      const token = tokenOrFileId as string;
      actualFileId = fileId;
      headers = {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      };
    } else {
      // approveFile(fileId) signature
      actualFileId = tokenOrFileId;
      headers = getAuthHeaders();
    }

    const response = await fetch(`${WEBUI_API_BASE_URL}/files/${actualFileId}/approve-file/`, {
      method: 'POST',
      headers,
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return {
      success: true,
      data
    };
  } catch (error) {
    console.error('Error approving file:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to approve file'
    };
  }
}

export async function deleteFile(fileId: string | number): Promise<ApiResponse<any>> {
  try {
    const response = await fetch(`${WEBUI_API_BASE_URL}/files/${fileId}/delete/`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return {
      success: true,
      data: { message: 'File deleted successfully' }
    };
  } catch (error) {
    console.error('Error deleting file:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to delete file'
    };
  }
}

// AI Comments API with multiple signatures
export async function getAIComments(fileId: string | number): Promise<ApiResponse<any>>;
export async function getAIComments(token: string, fileId: string | number): Promise<ApiResponse<any>>;
export async function getAIComments(
  tokenOrFileId: string | number,
  fileId?: string | number
): Promise<ApiResponse<any>> {
  try {
    let actualFileId: string | number;
    let headers: Record<string, string>;

    if (fileId !== undefined) {
      // getAIComments(token, fileId) signature
      const token = tokenOrFileId as string;
      actualFileId = fileId;
      headers = {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      };
    } else {
      // getAIComments(fileId) signature
      actualFileId = tokenOrFileId;
      headers = getAuthHeaders();
    }

    const response = await fetch(`${WEBUI_API_BASE_URL}/files/${actualFileId}/ai-comments/`, {
      headers,
    });

    if (!response.ok) {
      if (response.status === 404) {
        // Return empty comments if endpoint doesn't exist yet
        return {
          success: true,
          comments: [],
          data: { comments: [] }
        };
      }
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return {
      success: true,
      comments: data.comments || data.results || data || [],
      data
    };
  } catch (error) {
    console.error('Error fetching AI comments:', error);
    
    // Return empty comments instead of error for better UX
    return {
      success: true,
      comments: [],
      data: { comments: [] }
    };
  }
}

// Change Logs API
export interface ChangeLog {
  id: number;
  file: number;
  file_name: string;
  change_type: 'update' | 'merge_table' | 'comment_edit' | 'comment_remove' | 'comment_table_merge' | 'comment_undo';
  change_type_display: string;
  target_ref: string;
  source_ref?: string;
  old_data?: any;
  new_data?: any;
  comment_id?: number;
  user_id?: number;
  timestamp: string;
  additional_info?: any;
}

export interface ChangeLogsResponse {
  success: boolean;
  results?: ChangeLog[];
  count?: number;
  next?: string | null;
  previous?: string | null;
  data?: {
    change_logs: ChangeLog[];
  };
  error?: string;
}

export async function getChangeLogs(token: string, fileId?: number, url?: string): Promise<ChangeLogsResponse> {
  try {
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };

    // Use provided URL or build URL with optional file_id parameter
    let fetchUrl = url || `${WEBUI_API_BASE_URL}/change-logs/`;
    if (!url && fileId) {
      fetchUrl += `?file_id=${fileId}`;
    }

    const response = await fetch(fetchUrl, { headers });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    
    return {
      success: true,
      results: data.results || data,
      count: data.count,
      next: data.next,
      previous: data.previous,
      data: {
        change_logs: data.results || data
      }
    };
  } catch (error) {
    console.error('Error fetching change logs:', error);
    
    // Return empty logs instead of error for better UX
    return {
      success: true,
      results: [],
      data: { change_logs: [] }
    };
  }
}

// Function to view raw file with authentication
export async function viewRawFile(fileId: string | number): Promise<void> {
  try {
    const token = get(authToken);
    if (!token) {
      throw new Error('Authentication required');
    }

    // Fetch the file as a blob with authentication
    const response = await fetch(`${WEBUI_API_BASE_URL}/files/${fileId}/raw/`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch file: ${response.status}`);
    }

    // Get the blob and create an object URL
    const blob = await response.blob();
    const fileUrl = URL.createObjectURL(blob);
    
    // Open in new tab
    const newWindow = window.open(fileUrl, '_blank');
    
    // Clean up the object URL after a short delay
    setTimeout(() => {
      URL.revokeObjectURL(fileUrl);
    }, 1000);
    
  } catch (error) {
    console.error('Error viewing raw file:', error);
    throw error;
  }
}