---
title: Upload file, static asset và S3 presigned URL trong NestJS
type: knowledge
status: active
updated: 2026-12-21
---

# Upload file, static asset và S3 presigned URL trong NestJS

> TL;DR: NestJS dùng Multer qua `FileInterceptor`/`FilesInterceptor`; mặc định Multer giữ file trong bộ nhớ, muốn ghi đĩa phải cấu hình `MulterModule` với `diskStorage` và tự tạo thư mục. `ParseFilePipe` kiểm tra sau Multer nên thứ tự và giới hạn phải khớp; validate lỗi phải xoá file tạm. Static asset không đi qua guard. Với file lớn hoặc nhiều instance, presigned URL cho client PUT trực tiếp lên object storage, server chỉ cấp URL và kiểm tra metadata.

## Hiện trạng Seatly (2026-12-21)

- Endpoint `POST /uploads/images` (`apps/api/src/routes/uploads/`) dùng `FileInterceptor('file', { limits: { fileSize: 4MB, files: 1 } })`, guard `@Roles(OWNER, EMPLOYEE)`; memory storage nên đọc `file.buffer`.
- `UploadsService.uploadImage` kiểm tra có file, kích thước ≤ `MAX_IMAGE_SIZE` (4MB), magic bytes JPG/PNG/WEBP rồi upload bằng `UTApi.uploadFiles(new UTFile(...))` của UploadThing; trả `{ url, key, name, size }`. URL được lưu vào `menu_items.image_url` cho ảnh món và `users.avatar_url` cho ảnh đại diện.
- Error key: `Error.UploadFileRequired`, `Error.UploadFileTypeInvalid`, `Error.UploadFileTooLarge` (413), `Error.UploadStorageNotConfigured` (503), `Error.UploadStorageFailed` (502); env `UPLOADTHING_TOKEN` optional, service báo lỗi rõ nếu thiếu.
- BFF `apps/web/src/app/api/uploads/images/route.ts` forward multipart qua `forwardStaffRequest`; UI `DishImageUpload` và `AccountAvatarUpload` kiểm tra client (JPG/PNG/WEBP, ≤4MB) và preview. Ảnh đại diện được cập nhật qua `PATCH /auth/me` (Owner/Employee tự đổi) hoặc `PATCH /accounts/:id` (Owner đổi cho mọi tài khoản). Chưa có cleanup/xoá file cũ trên UploadThing, chưa có test riêng cho upload.
- Các pattern Multer/diskStorage/S3 bên dưới vẫn hữu ích cho tham chiếu; Seatly hiện dùng UploadThing + memory buffer.

## 1. Nhận file với Multer interceptor

```ts
@Post('upload')
@UseInterceptors(FileInterceptor('file'))
upload(@UploadedFile() file: Express.Multer.File) {
  return this.mediaService.upload(file)
}
```

- `@nestjs/platform-express` đã kéo theo `multer`; chỉ cần cài `@types/multer` (devDependency) để có kiểu `Express.Multer.File`.
- Một file: `FileInterceptor('file')` + `@UploadedFile()`.
- Nhiều file cùng key: `FilesInterceptor('files', maxCount, localOptions)` + `@UploadedFiles() files: Array<Express.Multer.File>`; đổi đồng bộ cả ba chỗ: interceptor, decorator, kiểu tham số.
- Key trong `form-data` phải trùng `fieldName`.
- **Pitfall “upload 201 nhưng không có file”**: chưa cấu hình `dest`/`storage` thì Multer dùng memory storage, file chỉ có trong `file.buffer` và không xuất hiện trên đĩa.
- Lỗi `Unexpected field` có thể do sai key **hoặc** vượt `maxCount`; `File too large` do vượt `limits.fileSize`.

## 2. `MulterModule` và `diskStorage`

```ts
MulterModule.register({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname)}`),
  }),
})
```

- `MulterModule.register(...)` đặt trong module sở hữu tính năng upload (không nhất thiết ở `AppModule`).
- `dest: './upload'` đặt tên ngẫu nhiên và **mất phần mở rộng**; muốn kiểm soát tên thì dùng `diskStorage` với `uuid` + `path.extname(file.originalname)`.
- `diskStorage` không tự tạo thư mục đích. Tạo thư mục trong constructor của module hoặc trước khi upload: `if (!existsSync(uploadDir)) mkdirSync(uploadDir, { recursive: true })`. Dùng `path.resolve('upload')` để không phụ thuộc cwd.
- Trong callback `filename`, `file.filename` chưa có giá trị; dùng `file.originalname`.
- Thêm thư mục upload vào `.gitignore`.

## 3. Validate file bằng `ParseFilePipe`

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

- `MaxFileSizeValidator` tính bằng byte. `FileTypeValidator` nhận string hoặc regex; ở các bản mới nó đọc thêm magic number từ `file.buffer`. Với `diskStorage` (không có `buffer`), cần `skipMagicNumbersValidation: true` hoặc chuyển sang memoryStorage, nếu không file hợp lệ vẫn bị từ chối.
- MIME type do client khai báo nên không phải lớp bảo mật tuyệt đối; nếu cần chắc chắn thì đọc magic bytes hoặc xử lý file lại phía server.
- **Thứ tự chạy**: Multer interceptor chạy trước (kèm `limits.fileSize`), `ParseFilePipe` chạy sau. Nếu `limits.fileSize` nhỏ hơn `maxSize` của validator thì file bị Multer chặn trước và validator không bao giờ chạy. Đặt `limits.fileSize` ≥ ngưỡng muốn kiểm tra.
- Muốn luật riêng (ví dụ kích thước ảnh, đuôi cụ thể) thì viết validator kế thừa `FileValidator`.

## 4. Xoá file tạm khi validate thất bại

Multer đã ghi file xuống đĩa rồi `ParseFilePipe` từ chối → file rác còn lại vì service không được gọi. Tạo pipe kế thừa `ParseFilePipe`:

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

- `unlink` từ `fs/promises`; phải `throw error` sau khi xoá, nếu không lỗi validate bị nuốt thành thành công giả.
- Sau khi upload file lên nơi lưu trữ ngoài (S3), cũng phải `unlink(file.path)` để dọn file tạm.

## 5. Static asset và giới hạn guard

```ts
const app = await NestFactory.create<NestExpressApplication>(AppModule)
app.useStaticAssets(uploadDir, { prefix: '/media/static' })
```

- `useStaticAssets` cần generic `NestExpressApplication`; không có prefix thì file phục vụ ở gốc domain. URL trả client nên ghép từ biến môi trường (ví dụ `PREFIX_STATIC_ENDPOINT`) để đổi môi trường một chỗ.
- `useStaticAssets` là middleware Express, chạy trước router nên **không gắn guard được** — mọi file trong thư mục public với bất kỳ ai, handler `@Get` cũng không được gọi. Không đặt file nhạy cảm ở đây.
- Muốn phân quyền: bỏ `useStaticAssets`, viết endpoint có guard và `res.sendFile(path.resolve(uploadDir, filename), callback)`. Callback chỉ chạy khi có lỗi; khi lỗi dựng `NotFoundException`, rồi trả `notFound.getStatus()`/`getResponse()` để format 404 thống nhất. Không gọi `res.send` sau `sendFile`.

## 6. Upload lên object storage S3 (pattern chung)

- Cùng SDK `@aws-sdk/client-s3` dùng được cho AWS, DigitalOcean, VNData… Khác nhau chủ yếu ở `endpoint`, `region`, credentials. Với nhà cung cấp không phải AWS, phải khai báo `endpoint`, nếu không SDK gọi nhầm sang Amazon.
- `S3Service` giữ một client `S3` duy nhất, đặt trong `SharedModule` và export.
- File lớn dùng `Upload` từ `@aws-sdk/lib-storage` (`client`, `params: { Bucket, Key, Body, ContentType }`, `partSize`, `queueSize`, `leavePartsOnError: false`); `.done()` trả Promise.
- `Key` dùng `/` làm phân cách; `ContentType` phải đúng (`file.mimetype`) để trình duyệt hiển thị thay vì tải về. Trả DTO rõ ràng `{ url }`.

## 7. Presigned URL

Client xin URL từ server rồi `PUT` trực tiếp lên bucket, tránh server làm trung gian và tránh lộ access key:

```ts
const command = new PutObjectCommand({
  Bucket: envConfig.S3_BUCKET_NAME,
  Key: key,
  ContentType: contentType,
})
const presignedUrl = await getSignedUrl(this.s3, command, { expiresIn: 60 * 10 })
return { presignedUrl, url: presignedUrl.split('?')[0] }
```

- Tạo bằng `PutObjectCommand` + `getSignedUrl` từ `@aws-sdk/s3-request-presigner`; đoán `contentType` bằng `mime.lookup(filename) || 'application/octet-stream'`.
- Sinh tên file ngẫu nhiên phía server trước khi ký; không tin `filename` client đặt.
- `expiresIn` nên ngắn; một URL chỉ dùng cho một file, không validate nội dung thay cho bucket policy/CORS.
- S3 không trả URL sau upload nên server trả kèm URL gốc `presignedUrl.split('?')[0]`.
- Phía client: `axios.put(presignedUrl, file, { headers: { 'Content-Type': file.type } })`, body là file/binary trực tiếp, không bọc `FormData`. Dùng `axios` trần vì instance có gắn token/baseURL sẽ gửi Authorization và bị S3 từ chối.
- Lỗi CORS xảy ra ở bước PUT lên bucket: cần cấu hình CORS cho bucket với `AllowedMethods` gồm `GET` và `PUT`, `AllowedOrigin` cụ thể khi production. Cấu hình CORS/policy là cấu hình trên bucket, chỉ chạy một lần, không đặt trong constructor service.
- **Validate khi dùng presigned URL**: S3 không kiểm tra file. Có thể chặn file quá lớn ngay tại API cấp URL bằng schema (`filename`, `filesize`) và chặn sớm phía client, nhưng client sửa được metadata; muốn chắc chắn thì dùng trigger/Lambda kiểm tra file sau khi upload và xoá nếu sai.

## 8. Checklist

- [ ] Đã cấu hình `storage`/`dest`; không vô tình để memory storage mà tưởng có file trên đĩa.
- [ ] Thư mục upload được tạo lúc khởi động; đường dẫn dùng `path.resolve`.
- [ ] Giới hạn Multer và validator khớp nhau; file validate lỗi được xoá bằng `ParseFilePipeWithUnlink`.
- [ ] Không dùng `useStaticAssets` cho file cần phân quyền.
- [ ] Bucket CORS cho phép `PUT`; client gửi đúng `Content-Type`; presigned URL hết hạn ngắn.
- [ ] File nhạy cảm không truy cập công khai; validate file phía server khi có thể.

## 9. Liên quan

- [Validation và serialization trong NestJS với Zod](./pattern-nestjs-validation-and-serialization.md)
- [Kiến trúc module, dependency injection và cấu trúc dự án](./concept-nestjs-architecture-and-di.md)
- [Swagger, rate limit, Helmet và Pino logging](./pattern-nestjs-http-hardening.md)
