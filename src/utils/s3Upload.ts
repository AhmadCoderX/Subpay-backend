// utils/s3Upload.ts - stub (aws-sdk not used)
export const uploadToS3 = async (
  _fileBuffer: Buffer,
  _fileName: string,
  _mimeType: string,
  _folder: string = 'uploads'
): Promise<string> => {
  return Promise.reject(new Error("S3 is not configured. Install and configure aws-sdk to enable uploads."));
};
