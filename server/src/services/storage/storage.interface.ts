export interface MulterFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface UploadedFile {
  path: string;
  filename: string;
  originalName: string;
  mimetype: string;
  size: number;
}

export interface IStorageService {
  upload(file: MulterFile, subfolder: string): Promise<UploadedFile>;
  /**
   * Stores a raw buffer under a server-chosen, random filename. The extension
   * must come from content inspection, never from a browser-supplied filename.
   */
  uploadBuffer(buffer: Buffer, subfolder: string, extension: string): Promise<UploadedFile>;
  getFilePath(relativePath: string): string;
  delete(relativePath: string): Promise<void>;
}
