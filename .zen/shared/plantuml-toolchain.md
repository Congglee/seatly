---
title: PlantUML local toolchain
type: shared
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# PlantUML local toolchain

> Mục đích: cho agent render `.puml` locally, không phụ thuộc Kroki. Đã kiểm tra lại ngày 2026-12-27: `plantuml -checkonly`, `-tsvg` và `-tpng` chạy thành công cho toàn bộ 8 diagram Seatly (gồm mô hình nhiều tab thanh toán `D-047`).

## Thành phần

- Java runtime: `java` trên PATH.
- Graphviz: `dot` trên PATH; `GRAPHVIZ_DOT` trỏ tới `dot`.
- PlantUML: lệnh `plantuml` trên PATH; jar ở `PLANTUML_JAR`.
- Phiên bản đã kiểm tra: PlantUML 1.2026.10, Graphviz 16.1.2.
- Giới hạn ảnh: `PLANTUML_LIMIT_SIZE=8192`, đặt trong wrapper `plantuml`.

## Lệnh

Render một file:

```powershell
plantuml -tsvg -charset UTF-8 path/to/file.puml
plantuml -tpng -charset UTF-8 path/to/file.puml
```

Render cả thư mục:

```powershell
plantuml -tsvg -charset UTF-8 path/to/dir
```

Kiểm tra cú pháp:

```powershell
plantuml -checkonly path/to/file.puml
```

Fallback nếu `plantuml` chưa có trên PATH của process hiện tại:

```powershell
java -Dfile.encoding=UTF-8 -DPLANTUML_LIMIT_SIZE=8192 -jar $env:PLANTUML_JAR -tsvg -charset UTF-8 path/to/file.puml
```

## Quy ước

- File UTF-8; `skinparam defaultFontName "Arial"`; `dpi 300` cho báo cáo.
- Source: `.zen/knowledge/architecture/diagrams/`.
- ERD dùng DBML/dbdiagram; PlantUML chỉ cho Use Case, Class, Sequence, Activity.
- Không ghi đường dẫn tuyệt đối vào tài liệu; dùng `plantuml`, `dot`, `PLANTUML_JAR`.

## Unknowns

- Chưa cấu hình VS Code extension; agent dùng CLI.
- Chưa có CI render; có thể thêm sau.
- Nếu mở terminal mới mà `plantuml` vẫn không có, kiểm tra user PATH và `PLANTUML_JAR`.
