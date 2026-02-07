// utils/cloudinary.ts - stub (cloudinary package not used)
export const uploadToCloudinary = (
  _fileBuffer: Buffer,
  _fileName: string
): Promise<string> => {
  return Promise.reject(new Error("Cloudinary is not configured. Install and configure the cloudinary package to enable uploads."));
};
