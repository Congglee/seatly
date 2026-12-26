---
title: Upload file, static asset và S3 presigned URL trong NestJS
type: knowledge
status: active
updated: 2026-12-26
---

# Upload file, static asset và S3 presigned URL trong NestJS

> TL;DR: Upload trong Nest dùng Multer qua `FileInterceptor`/`FilesInterceptor`. Không cấu hình storage thì file nằm trong bộ nhớ (`file.buffer`); muốn ghi đĩa phải cấu hình `MulterModule` với `diskStorage` và tự tạo thư mục. `ParseFilePipe` chạy sau Multer nên giới hạn phải khớp; validate lỗi phải xoá file tạm. Static asset không đi qua guard. Seatly hiện dùng memory storage + UploadThing; presigned URL là pattern tham khảo cho file lớn.

## 1. Hiện trạng Seatly (Observed, 2026-12-26)

- `POST /uploads/images` (`apps/api/src/routes/uploads/`) dùng `FileInterceptor('file', { limits: { fileSize: 4MB, files: 1 } })`, guard `@Roles(OWNER, EMPLOYEE)`; memory storage nên đọc `file.buffer`.
- Service kiểm tra có file, kích thước ≤ 4MB, magic bytes JPG/PNG/WEBP rồi upload bằng `UTApi.uploadFiles(new UTFile(...))` của UploadThing; trả `{ url, key, name, size }`.
- URL được lưu vào `menu_items.image_url` (ảnh món) hoặc `users.avatar_url` (ảnh đại diện).
- Error key: `Error.UploadFileRequired`, `Error.UploadFileTypeInvalid`, `Error.UploadFileTooLarge` (413), `Error.UploadStorageNotConfigured` (503), `Error.UploadStorageFailed` (502); env `UPLOADTHING_TOKEN` là tùy chọn, thiếu thì service báo lỗi rõ.
- BFF `apps/web/src/app/api/uploads/images/route.ts` nhận `FormData` rồi forward multipart sang backend; UI kiểm tra client (JPG/PNG/WEBP, ≤ 4MB) và hiển thị preview.
- Chưa có cleanup/xoá file cũ trên UploadThing và chưa có test riêng cho upload.

## 2. Multer interceptor và storage

```ts
@Post('upload')
@UseInterceptors(FileInterceptor('file'))
upload(@UploadedFile() file: Express.Multer.File) {
  return this.mediaService.upload(file)
}
```

- `@nestjs/platform-express` đã kèm Multer; chỉ cần cài `@types/multer` (devDependency) để có kiểu `Express.Multer.File`.
- Một file: `FileInterceptor('file')` + `@UploadedFile()`.
- Nhiều file cùng key: `FilesInterceptor('files', maxCount, options)` + `@UploadedFiles() files: Array<Express.Multer.File>`; đổi đồng bộ cả interceptor, decorator và kiểu tham số.
- Key trong `form-data` phải trùng `fieldName`; lỗi `Unexpected field` thường do sai key hoặc vượt `maxCount`; `File too large` do vượt `limits.fileSize`.
- **Upload trả 201 nhưng không có file trên đĩa**: chưa cấu hình storage nên Multer dùng memory storage, file chỉ nằm trong `file.buffer`.

Muốn ghi đĩa, cấu hình `MulterModule.register({...})` trong module sở hữu upload:

```ts
MulterModule.register({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname)}`),
  }),
})
```

- `dest: './upload'` tự sinh tên ngẫu nhiên nhưng **mất phần mở rộng**; dùng `diskStorage` nếu cần giữ đuôi file.
- `diskStorage` không tự tạo thư mục đích: `mkdirSync(path.resolve('upload'), { recursive: true })` khi khởi động; thêm thư mục upload vào `.gitignore`.
- Trong callback `filename`, `file.filename` chưa có; dùng `file.originalname`.

## 3. Validate file và dọn file tạm

```ts
@UploadedFile(
  new ParseFilePipe({
    validators: [
      new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }),
      new FileTypeValidator({ fileType: /(jpg|jpeg|png|webp)$/ }),
    ],
  }),
)
```

- `MaxFileSizeValidator` tính bằng byte. `FileTypeValidator` kiểm tra regex/MIME; bản mới đọc thêm magic number từ `file.buffer`. Với `diskStorage` không có `buffer`, cần `skipMagicNumbersValidation: true` hoặc chuyển sang memory storage.
- MIME type do client gửi có thể giả mạo; cần chắc chắn thì đọc magic bytes hoặc xử lý lại file phía server.
- **Thứ tự chạy**: Multer (kèm `limits.fileSize`) chạy trước, `ParseFilePipe` chạy sau. Nếu `limits.fileSize` nhỏ hơn `maxSize` của validator, file bị Multer chặn trước. Đặt `limits.fileSize` ≥ ngưỡng muốn kiểm tra.
- Luật riêng (kích thước ảnh, đuôi cụ thể) có thể viết class kế thừa `FileValidator`.

Khi `diskStorage` + `ParseFilePipe` từ chối file, file đã ghi xuống đĩa vẫn còn nếu không dọn. Tạo pipe kế thừa `ParseFilePipe` xoá file trước khi ném lỗi:

```ts
export class ParseFilePipeWithUnlink extends ParseFilePipe {
  async transform(files: Array<Express.Multer.File>): Promise<any> {
    return super.transform(files).catch(async (error) => {
      await Promise.all(files.map((file) => unlink(file.path)))
      throw error
    })
  }
}
```

- `unlink` từ `fs/promises`; phải `throw error` sau khi xoá, đừng nuốt lỗi validate.
- Sau khi upload file lên nơi lưu trữ ngoài (S3…), cũng `unlink(file.path)` để dọn file tạm.

## 4. Static asset và phân quyền

```ts
const app = await NestFactory.create<NestExpressApplication>(AppModule)
app.useStaticAssets(uploadDir, { prefix: '/media/static' })
```

- Cần generic `NestExpressApplication`; URL trả client nên ghép từ biến môi trường để đổi môi trường một chỗ.
- `useStaticAssets` là middleware Express, chạy trước router nên **không gắn guard được**; mọi file trong thư mục public với bất kỳ ai. Không đặt file nhạy cảm ở đây.
- Muốn phân quyền: bỏ `useStaticAssets`, viết endpoint có guard rồi `res.sendFile(path.resolve(uploadDir, filename), callback)`. Callback chỉ chạy khi có lỗi; dựng `NotFoundException` và trả theo format chung, không gọi `res.send` sau `sendFile`.

## 5. Object storage S3 và presigned URL

- Dùng `@aws-sdk/client-s3` cho AWS, DigitalOcean, VNData…; nhà cung cấp khác AWS cần khai báo `endpoint` kẻo SDK gọi nhầm Amazon. Giữ một client `S3` trong `S3Service` ở `SharedModule`.
- File lớn dùng `Upload` từ `@aws-sdk/lib-storage` (`Bucket`, `Key`, `Body`, `ContentType`, `leavePartsOnError: false`); `Key` dùng `/` làm phân cách; `ContentType` phải đúng để trình duyệt hiển thị thay vì tải về.
- Presigned URL: client xin URL từ server rồi `PUT` trực tiếp lên bucket, tránh server làm trung gian và tránh lộ access key.

```ts
const command = new PutObjectCommand({ Bucket, Key: key, ContentType: contentType })
const presignedUrl = await getSignedUrl(this.s3, command, { expiresIn: 60 * 10 })
return { presignedUrl, url: presignedUrl.split('?')[0] }
```

- Tạo bằng `PutObjectCommand` + `getSignedUrl` (`@aws-sdk/s3-request-presigner`); đoán `contentType` bằng `mime.lookup(filename) || 'application/octet-stream'`.
- Sinh tên file ngẫu nhiên phía server, không tin `filename` client đặt; `expiresIn` ngắn; mỗi URL dùng cho một file.
- Client gửi `PUT` trực tiếp body là file nhị phân với header `Content-Type` đúng, không bọc `FormData`. Dùng HTTP client trần vì client có gắn token/baseURL sẽ gửi `Authorization` và bị S3 từ chối.
- Lỗi CORS xảy ra ở bước `PUT`: cấu hình bucket cho phép `GET`/`PUT` với origin cụ thể ở production. Cấu hình bucket là việc một lần, không đặt trong constructor service.
- **S3 không validate nội dung file**: có thể chặn kích thước/định dạng tại API cấp URL nhưng client sửa được metadata; muốn chắc chắn cần trigger/Lambda kiểm tra sau upload và xoá file sai.

## 6. Checklist

- [ ] Đã cấu hình `storage`/`dest`; không vô tình để memory storage mà tưởng có file trên đĩa.
- [ ] Thư mục upload được tạo lúc khởi động bằng `path.resolve`.
- [ ] Giới hạn Multer và validator khớp nhau; file validate lỗi được xoá bằng `ParseFilePipeWithUnlink`.
- [ ] Không dùng `useStaticAssets` cho file cần phân quyền.
- [ ] Bucket CORS cho phép `PUT`; client gửi đúng `Content-Type`; presigned URL hết hạn ngắn.
- [ ] File nhạy cảm không truy cập công khai; validate file phía server khi có thể.

## 7. Liên quan

- [Validation và serialization](./pattern-nestjs-validation-and-serialization.md)
- [Kiến trúc module, DI và cấu trúc dự án](./concept-nestjs-architecture-and-di.md)
- [Swagger, rate limit, Helmet](./pattern-nestjs-http-hardening.md)
