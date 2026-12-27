const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const uploadDir = path.join(__dirname, "../../uploads");
const objectStorageEnabled =
  process.env.OBJECT_STORAGE_ENABLED === "true";

let s3Client = null;
let S3Commands = null;
function s3() {
  if (!objectStorageEnabled) return null;
  if (!S3Commands) {
    const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } =
      require("@aws-sdk/client-s3");
    S3Commands = { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand };
  }
  if (!s3Client) {
    const required = [
      "S3_ENDPOINT",
      "S3_REGION",
      "S3_BUCKET",
      "S3_ACCESS_KEY_ID",
      "S3_SECRET_ACCESS_KEY",
    ];
    const missing = required.filter((name) => !process.env[name]);
    if (missing.length)
      throw new Error("Object storage configuration is incomplete.");
    s3Client = new S3Commands.S3Client({
      region: process.env.S3_REGION,
      endpoint: process.env.S3_ENDPOINT,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
      },
    });
  }
  return s3Client;
}

function createFilename(originalName, mimetype) {
  const extension =
    mimetype === "image/jpeg"
      ? ".jpg"
      : mimetype === "image/png"
        ? ".png"
        : mimetype === "image/webp"
          ? ".webp"
          : path.extname(originalName).toLowerCase();
  return `photo-${crypto.randomUUID()}${extension}`;
}

async function saveUpload(file) {
  const filename = createFilename(file.originalname, file.mimetype);
  if (!objectStorageEnabled) {
    fs.mkdirSync(uploadDir, { recursive: true });
    await fs.promises.writeFile(path.join(uploadDir, filename), file.buffer);
  } else {
    await s3().send(
      new S3Commands.PutObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: filename,
        Body: file.buffer,
        ContentType: file.mimetype,
        CacheControl: "private, max-age=0",
      }),
    );
  }
  return { filename, photoUrl: `/uploads/${filename}` };
}

async function getUpload(filename) {
  if (!/^[a-zA-Z0-9_.-]+$/.test(filename) || filename.includes("..")) return null;
  if (!objectStorageEnabled) {
    const filePath = path.resolve(uploadDir, filename);
    if (path.dirname(filePath) !== path.resolve(uploadDir)) return null;
    if (!fs.existsSync(filePath)) return null;
    return {
      localPath: filePath,
      contentType: filename.endsWith(".png")
        ? "image/png"
        : filename.endsWith(".webp")
          ? "image/webp"
          : "image/jpeg",
    };
  }
  let result;
  try {
    result = await s3().send(
      new S3Commands.GetObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: filename,
      }),
    );
  } catch (error) {
    if (error.name === "NoSuchKey" || error.Code === "NoSuchKey") return null;
    throw error;
  }
  return {
    body: result.Body,
    contentType: result.ContentType || "application/octet-stream",
  };
}

async function deleteUpload(filename) {
  if (!/^[a-zA-Z0-9_.-]+$/.test(filename) || filename.includes("..")) return;
  if (!objectStorageEnabled) {
    await fs.promises.unlink(path.join(uploadDir, filename)).catch(() => {});
    return;
  }
  await s3().send(
    new S3Commands.DeleteObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: filename,
    }),
  );
}

module.exports = {
  objectStorageEnabled,
  uploadDir,
  saveUpload,
  getUpload,
  deleteUpload,
};
