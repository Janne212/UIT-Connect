# Hướng dẫn dùng GitHub cho nhóm UIT Connect

Repo: https://github.com/Janne212/UIT-Connect

Tài liệu này dành cho mọi thành viên: frontend, backend và người vào nhóm sau.
Đọc mục 1–4 là đủ để bắt đầu làm việc. Các mục sau dùng khi cần tra cứu.

---

## 1. Hiểu nhanh

- **GitHub** giữ bản code chung của cả nhóm.
- Mỗi người **clone** (tải) repo về máy một lần, sửa code trên máy mình bằng VS Code.
- Sửa xong thì **push** (đẩy) lên GitHub, rồi mở **Pull Request** (PR) để nhóm xem và gộp vào code chung.
- Muốn lấy code mới của người khác thì **pull** (kéo) về.

```
            GitHub (bản chung)
           ▲ push        │ pull
           │             ▼
     Máy bạn A       Máy bạn B
```

## 2. Cài đặt (làm 1 lần)

1. Cài **Git**: https://git-scm.com (Windows chọn mặc định hết).
2. Cài **Node.js 22**: https://nodejs.org (bản LTS).
3. Cài **VS Code**: https://code.visualstudio.com
4. Khai báo tên và email (dùng email đăng ký GitHub):
   ```bash
   git config --global user.name "Tên của bạn"
   git config --global user.email "email@github.com"
   ```
5. Nhờ chủ repo thêm bạn vào **Settings → Collaborators** để có quyền đẩy code.
6. Tải repo về máy. Nên đặt **ngoài OneDrive** (OneDrive hay khoá file khi chạy `npm install`):
   ```bash
   cd C:\code
   git clone https://github.com/Janne212/UIT-Connect.git
   cd UIT-Connect
   npm install
   npm run dev
   ```
   Mở http://localhost:3000 để xem trang web.

Từ đây chỉ cần mở thư mục `UIT-Connect` trong VS Code (**File → Open Folder**). Các lệnh gõ ở **Terminal → New Terminal** ngay trong VS Code.

## 3. Các nhánh

```
main          ← bản demo / nộp bài. KHÔNG đẩy thẳng vào.
└── develop   ← code chung của cả nhóm. KHÔNG đẩy thẳng vào.
    ├── feature/...   làm tính năng, trang mới
    ├── fix/...       sửa lỗi, chỉnh cho khớp Figma
    └── docs/...      tài liệu, báo cáo
```

| Nhánh | Dùng để | Ai được gộp vào |
|---|---|---|
| `main` | Bản ổn định để demo, nộp bài | Chỉ gộp từ `develop` qua Pull Request, khi cả nhóm đồng ý |
| `develop` | Nơi gộp code hằng ngày | Gộp từ các nhánh làm việc qua Pull Request |
| `feature/...`, `fix/...`, `docs/...` | Nhánh tạm của từng người, từng việc | Người làm việc đó. Gộp xong thì xoá |

**Đặt tên nhánh:** chữ thường, không dấu, nối bằng gạch ngang.

| Ví dụ | Ý nghĩa |
|---|---|
| `feature/trang-nhom` | Làm trang nhóm |
| `fix/header-mobile` | Sửa header trên điện thoại |
| `feature/backend-dang-nhap` | Backend: đăng nhập |
| `feature/ghep-api-ket-noi` | Ghép frontend với API kết nối |
| `docs/bao-cao-cuoi-ky` | Viết báo cáo |

`feature/` chỉ là một phần của tên nhánh, **không phải thư mục**, không cần tạo gì trước.

## 4. Quy trình làm một việc (quan trọng nhất)

**Bước 1. Lấy code mới nhất**
```bash
git checkout develop
git pull
```

**Bước 2. Tạo nhánh cho việc của mình**
```bash
git checkout -b feature/ten-viec
```

**Bước 3. Sửa code**, chạy `npm run dev` để kiểm tra.

**Bước 4. Lưu và đẩy lên**
```bash
git add .
git commit -m "Mô tả ngắn việc đã làm"
git push -u origin feature/ten-viec
```
Các lần đẩy sau trên cùng nhánh chỉ cần `git push`.

**Bước 5. Mở Pull Request**
1. Vào trang repo, bấm **Compare & pull request**.
2. Chọn **base: `develop`** ← **compare: nhánh của bạn**.
3. Ghi tiêu đề và mô tả đã làm gì, kèm ảnh chụp nếu sửa giao diện.
4. Bấm **Create pull request**, rồi nhắn nhóm vào xem.

**Bước 6. Review và gộp**
- Một bạn khác xem code. Cần sửa thì cứ sửa tiếp trên nhánh đó rồi `git push`, PR tự cập nhật.
- Ổn rồi thì bấm **Merge pull request**, sau đó **Delete branch**.

**Bước 7.** Làm việc tiếp theo thì quay lại bước 1.

## 5. Viết commit

Ngắn gọn, nói rõ đã làm gì. Nên bắt đầu bằng loại việc:

| Bắt đầu bằng | Khi nào | Ví dụ |
|---|---|---|
| `feat:` | Thêm chức năng | `feat: thêm trang thông báo` |
| `fix:` | Sửa lỗi | `fix: nút đăng xuất không hoạt động` |
| `style:` | Chỉnh giao diện, không đổi logic | `style: chỉnh khoảng cách thẻ bài toán` |
| `docs:` | Tài liệu | `docs: cập nhật FLOW.md` |
| `refactor:` | Sắp xếp lại code | `refactor: tách component bộ lọc` |

Có thể ghi thêm phần đụng tới: `feat(api): …`, `fix(web): …`, `feat(db): …`.

Commit nhỏ, thường xuyên (mỗi phần làm xong là commit) tốt hơn một commit khổng lồ cuối ngày.

## 6. Quy tắc chung

1. **Không** push thẳng vào `main` hay `develop`. Mọi thay đổi đi qua Pull Request.
2. **Luôn** `git pull` trên `develop` trước khi tạo nhánh mới.
3. Mỗi nhánh **một việc**. Làm xong là gộp, đừng để nhánh sống quá 1 tuần.
4. **Không** commit `node_modules/`, `.next/`, file `.env` hay mật khẩu, khoá bí mật. File `.gitignore` đã chặn sẵn, đừng xoá các dòng trong đó.
5. Trước khi mở PR, chạy `npm run build` để chắc chắn không lỗi.
6. Ai mở PR thì không tự gộp PR của mình, nhờ người khác xem trước.

**Người duyệt theo phần:**

| Phần | Người duyệt |
|---|---|
| `src/components/ui/`, `src/app/globals.css` (giao diện, màu, cỡ chữ) | Nhung |
| Các trang, `src/features/` | Nhóm frontend |
| Backend, database | Nhóm backend |
| `src/constants/roles.ts`, `src/proxy.ts` (phân quyền) | Trưởng nhóm |

## 7. Dành cho nhóm backend

**Tình hình hiện tại**
- `develop` đang có **frontend** theo Figma (Next.js, chạy bằng dữ liệu giả trong `src/api/mock/`).
- Nhánh **`UITConnect.v2`** có backend giai đoạn 1 (Supabase: `supabase/`, `src/lib/supabase`, `src/lib/services`, `src/lib/queries`, `tests/`) kèm các trang thô.
- Hai bên trùng nhiều file (`package.json`, `src/app/layout.tsx`, `src/proxy.ts`, `src/types/index.ts`…) và tên route khác nhau.

**Vì vậy:**
1. **Không merge thẳng `UITConnect.v2` vào `develop`**, sẽ xung đột rất nhiều file.
2. Làm backend tiếp trên các nhánh tạo từ `develop`, ví dụ `feature/backend-dang-nhap`.
3. Đưa phần backend thật (`supabase/`, `src/lib/supabase`, `src/lib/services`, `src/lib/queries`, `src/lib/validation`, `tests/`) vào code của `develop`. Bỏ các trang thô, vì giao diện đã có theo Figma.
4. **Ghép:** mọi dữ liệu frontend đi qua các hàm trong `src/api/*.ts` (ví dụ `listProblems`, `createProblemConnection`, `approvePost`). Chỉ cần thay thân các hàm này bằng lời gọi service hoặc Server Action thật, **giữ nguyên tên hàm và kiểu trả về** trong `src/types/index.ts`, thì giao diện không phải sửa.
5. Thống nhất với frontend trước khi đổi tên route hay tên trạng thái. Danh sách luồng và quyền xem ở `docs/FLOW.md`.
6. Ghép xong module nào thì xoá dữ liệu giả của module đó. Ghép xong hết thì xoá `src/api/mock/` và thanh đổi vai trò (`src/components/shared/dev-role-switcher/`).

**Bí mật và biến môi trường**
- Khoá Supabase, mật khẩu database để trong file `.env.local` trên máy mỗi người. **Không commit.**
- Commit file `.env.example` chỉ ghi tên biến, để trống giá trị, cho người khác biết cần điền gì.

## 8. Khi gặp sự cố

**Xung đột khi pull hoặc gộp (`CONFLICT`)**
1. Mở file bị báo trong VS Code. Chỗ xung đột có dạng:
   ```
   <<<<<<< HEAD
   code của bạn
   =======
   code của người khác
   >>>>>>> develop
   ```
2. Bấm **Accept Current**, **Accept Incoming** hoặc **Accept Both**, hoặc tự sửa lại cho đúng, rồi xoá các dòng `<<<<<<<`, `=======`, `>>>>>>>`.
3. Lưu file, rồi:
   ```bash
   git add .
   git commit -m "fix: giải quyết xung đột"
   git push
   ```
Không chắc thì hỏi người viết đoạn code kia trước khi chọn.

**Đang làm dở mà `develop` có code mới**
```bash
git pull origin develop
```
Chạy ngay trên nhánh của mình để cập nhật, có xung đột thì xử lý như trên.

**Lỡ sửa code trên `develop`, chưa commit**
```bash
git checkout -b feature/ten-viec
```
Thay đổi được mang sang nhánh mới, rồi commit như bình thường.

**Muốn bỏ hết thay đổi chưa commit của một file**
```bash
git restore ten-file
```

**`git push` báo bị từ chối (`rejected`)**
Trên GitHub có code mới hơn. Chạy `git pull` rồi `git push` lại.

**Pull code mới về mà chạy lỗi**
Chạy `npm install` (có thể có thư viện mới), rồi `npm run dev` lại.

## 9. Không quen gõ lệnh?

- **VS Code:** biểu tượng **Source Control** (hình nhánh cây) bên trái để commit; tên nhánh ở góc dưới bên trái để đổi hoặc tạo nhánh; nút **Sync Changes** để pull và push.
- **GitHub Desktop** (https://desktop.github.com): làm mọi thao tác bằng nút bấm.

Gõ lệnh hay bấm nút đều cho cùng kết quả. Quy trình ở mục 4 vẫn giữ nguyên.

## 10. Bảng lệnh nhanh

| Việc | Lệnh |
|---|---|
| Tải repo lần đầu | `git clone https://github.com/Janne212/UIT-Connect.git` |
| Xem đang ở nhánh nào, có gì thay đổi | `git status` |
| Chuyển nhánh | `git checkout ten-nhanh` |
| Tạo nhánh mới và chuyển sang | `git checkout -b ten-nhanh` |
| Kéo code mới | `git pull` |
| Chọn mọi thay đổi | `git add .` |
| Lưu thay đổi | `git commit -m "mô tả"` |
| Đẩy nhánh mới lên lần đầu | `git push -u origin ten-nhanh` |
| Đẩy các lần sau | `git push` |
| Xem lịch sử | `git log --oneline` |
| Cài thư viện | `npm install` |
| Chạy web | `npm run dev` |
| Kiểm tra trước khi mở PR | `npm run build` |
