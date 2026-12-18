# Cẩm nang hướng dẫn học, triển khai & hoàn thành ĐATN ấn tượng
Xây dựng hệ thống hỗ trợ tuyển dụng và quản lý đánh giá ứng viên

*Tài liệu cầm tay chỉ việc dành riêng cho sinh viên Nguyễn Đình Bảo Linh (MSSV: 1771020417; Lớp: CNTT 17-09) - Đọc dễ hiểu từ con số 0 & Sẵn sàng đưa trực tiếp vào AI hỗ trợ làm xong bài*

**Phân loại tài liệu:** Cẩm nang cá nhân hóa & Bộ khung trợ lý AI - Mã đề tài #364 (Tổ 4)  
**Đơn vị:** Khoa Công nghệ thông tin - Trường Đại học Đại Nam (Khóa K17, Năm học 2026 - 2027)

| Hạng mục | Thông tin chi tiết |
| :--- | :--- |
| **Sinh viên thực hiện** | **Nguyễn Đình Bảo Linh**; Mã sinh viên: `1771020417`; Lớp: **CNTT 17-09** |
| **Giảng viên hướng dẫn** | ThS. Lê Thái Bảo |
| **Tổ sinh hoạt chuyên môn** | **Tổ 4: Phần mềm Doanh nghiệp, TMĐT, Sự kiện & BI** (Họp Tổ 30 phút/tuần + Báo cáo 3 minh chứng trước 20:00 Chủ Nhật) |
| **Tên đề tài tiếng Việt** | Xây dựng hệ thống hỗ trợ tuyển dụng và quản lý đánh giá ứng viên |
| **Tên đề tài tiếng Anh** | Building a Recruitment Support and Candidate Evaluation Management System (ATS) |
| **Lộ trình K17 chính thức** | 01/12/2026 - 08/03/2027 (kèm 07 ngày chỉnh sửa, hoàn thiện sau bảo vệ) |
| **04 Cổng gác bắt buộc** | G1 Nộp đề cương: 15/12/2026; G2 Kiểm tra 50-60%: 11-15/01/2027; Khóa MVP trước Tết: 31/01/2027; G3 Nộp QC Khoa: 22/02/2027; G4 Bảo vệ: 03-08/03/2027 |

> Cách sử dụng hiệu quả nhất cuốn Cẩm nang riêng này: (1) Đọc kỹ Phần 1 đến Phần 4 trong 45 phút đầu để hiểu rõ đề tài ăn điểm ở đâu, cần học gì trước và làm gì từng tuần để gây ấn tượng mạnh với Hội đồng; (2) Tải thẳng tệp Cẩm nang này (.md hoặc .pdf/.docx) vào ChatGPT, Claude, Gemini hoặc đặt vào kho Git cho Cursor/Copilot, rồi copy lần lượt 08 Câu lệnh AI ở Phần 5 để có người trợ giảng 24/7 bám sát 100% đề cương của thầy hướng dẫn.

---


## PHẦN 1. TỔNG QUAN ĐỀ TÀI DỄ HIỂU & BÍ KÍP GÂY ẤN TƯỢNG VỚI HỘI ĐỒNG


### 1.1. Hiểu trọn vẹn đề tài của bạn trong 60 giây (Ngôn ngữ đời thường)

Phòng Nhân sự (HR) mỗi đợt tuyển dụng nhận hàng trăm file CV PDF/DOCX bố cục khác nhau phải mở đọc tay từng file, dễ bỏ sót ứng viên tốt hoặc gửi trùng lịch, còn khi vào vòng phỏng vấn 3 người cùng ngồi hỏi thì dễ chấm điểm cảm tính theo người nói trước. Đề tài của bạn xây dựng hệ thống Quản trị tuyển dụng nội bộ (ATS): tự động đọc PDF/DOCX bóc tách kỹ năng đối sánh minh bạch với JD, quản lý phễu Kanban nhiều vòng và chấm phỏng vấn độc lập ẩn điểm (Blind Scorecard).

> **Hình ảnh ví von dễ nhớ để bạn giải thích cho bất kỳ ai:** Chuẩn hóa quy trình tuyển dụng nội bộ bằng 'Bộ đọc CV đa bố cục giải thích rõ tiêu chí khớp' và 'Phòng chấm phỏng vấn độc lập ẩn điểm (Blind Scorecard)': giúp HR thấy rõ ứng viên khớp hay thiếu kỹ năng nào và ngăn hiệu ứng chấm điểm hùa theo người nói trước.


### 1.2. Vì sao đề tài này cần thiết và giải quyết khoảng trống nào? (Tóm lược cho Chương 1)

Trong công tác thu hút nhân tài tại các doanh nghiệp công nghệ và dịch vụ hiện nay, một đợt đăng tuyển vị trí kỹ sư phần mềm hoặc chuyên viên nghiệp vụ thường thu nhận hàng chục đến hàng trăm hồ sơ ứng tuyển (CV) dưới định dạng PDF và DOCX từ nhiều kênh khác nhau. Khi quản lý bằng thư mục tệp tin và bảng tính Excel rời rạc, bộ phận Nhân sự (HR) mất rất nhiều thời gian đọc lọc thủ công từng hồ sơ, dễ bỏ sót ứng viên tiềm năng, chậm phản hồi lịch phỏng vấn và khó tra cứu lại lịch sử ứng viên từng nộp hồ sơ ở các đợt trước.

Hơn nữa, khâu đánh giá phỏng vấn tại nhiều đơn vị hiện thiếu tính chuẩn hóa và khách quan: các thành viên hội đồng phỏng vấn thường ghi chú tự do ra giấy hoặc trao đổi miệng ngay trong phòng họp, dễ chịu tác động bởi hiệu ứng đám đông (người chấm sau bị ảnh hưởng bởi nhận xét của người chấm trước) và không có khung tiêu chí định lượng thống nhất gắn với yêu cầu công việc (Job Description - JD) để so sánh công bằng giữa các ứng viên cùng vòng.

Để giải quyết toàn diện hai vấn đề trên và vượt hẳn lên khỏi một trang web đăng tin việc làm đơn giản, đề tài tập trung xây dựng Hệ thống Quản trị Tuyển dụng và Đánh giá Ứng viên (Applicant Tracking System - ATS). Điểm nhấn kỹ thuật của hệ thống nằm ở hai mô-đun cốt lõi: (1) Mô-đun tự động bóc tách văn bản hồ sơ CV (PDF/DOCX Parsing) và đối sánh độ khớp đa tiêu chí với yêu cầu vị trí tuyển dụng (hiển thị minh bạch danh sách kỹ năng đã khớp, kỹ năng còn thiếu và kinh nghiệm liên quan thay vì chấm điểm hộp đen); và (2) Mô-đun quản lý đánh giá ứng viên theo Phiếu điểm cấu trúc độc lập (Blind Structured Scorecard) cho từng vòng tuyển dụng.

Hệ thống giúp doanh nghiệp chuẩn hóa toàn bộ phễu tuyển dụng từ lúc nhận CV, sàng lọc sơ bộ, điều phối lịch phỏng vấn, thu thập phiếu chấm độc lập của hội đồng chuyên môn cho đến bước ra quyết định tuyển dụng và gửi thư thông báo tự động theo mẫu. Đề tài kết hợp chặt chẽ giữa thiết kế phần mềm quy trình doanh nghiệp với kỹ thuật xử lý văn bản hồ sơ thực tiễn.


### 1.3. Mục tiêu cần đạt & Ranh giới phạm vi (Làm gì - Không làm gì để không quá tải)

**Mục tiêu tổng quát:** Xây dựng hoàn chỉnh hệ thống Web hỗ trợ quản lý quy trình tuyển dụng nội bộ doanh nghiệp (ATS), tích hợp bóc tách thông tin CV tự động để đối sánh minh bạch với yêu cầu công việc và quản lý chấm điểm đánh giá ứng viên khách quan qua các vòng phỏng vấn.

**04 Mục tiêu cụ thể bạn sẽ lần lượt chinh phục:**

1. Khảo sát quy trình tuyển dụng nhiều vòng tại doanh nghiệp (Tiếp nhận hồ sơ -> Sàng lọc CV -> Bài kiểm tra kỹ thuật -> Phỏng vấn chuyên môn -> Đề nghị nhận việc) và phương pháp đánh giá ứng viên theo năng lực.
2. Thiết kế kiến trúc hệ thống, lược đồ CSDL quản lý kho nhân tài (Talent Pool), mô-đun trích xuất cấu trúc từ tệp CV (PDF/DOCX) và thuật toán chấm độ khớp JD - CV có giải thích chi tiết từng nhóm tiêu chí.
3. Xây dựng giao diện quản lý phễu tuyển dụng trực quan (Kanban Pipeline), lịch hẹn phỏng vấn, cơ chế chấm phiếu đánh giá độc lập (ẩn điểm giữa các người chấm cho tới khi nộp phiếu) và gửi email thông báo tự động.
4. Kiểm thử độ chính xác bóc tách thông tin trên bộ 40-50 mẫu CV đa bố cục (tiếng Việt và tiếng Anh), kiểm thử quy trình tổng hợp phiếu điểm hội đồng và bảo mật thông tin cá nhân ứng viên.

| Khía cạnh phạm vi | Nội dung khóa cứng theo Đề cương đã chuẩn hóa của Khoa |
| --- | --- |
| Đối tượng nghiên cứu | Đối tượng nghiên cứu gồm quy trình nghiệp vụ hệ thống quản lý ứng viên (ATS Pipeline Workflow), kỹ thuật trích xuất văn bản và thông tin thực thể có cấu trúc từ tài liệu PDF/DOCX (thông tin liên hệ, danh mục kỹ năng, học vấn, kinh nghiệm), phương pháp đối sánh hồ sơ - công việc giải thích được (Keyword/Skill Ontology + Semantic Matching) và mô hình đánh giá phỏng vấn có cấu trúc (Structured Interview Rubric). Đối tượng sử dụng là ứng viên, chuyên viên tuyển dụng HR, người phỏng vấn chuyên môn và quản lý tuyển dụng. |
| Phạm vi chức năng & Lõi MVP | Thực hiện khép kín quy trình tuyển dụng của một doanh nghiệp: quản lý đợt và vị trí tuyển dụng (kèm trọng số kỹ năng bắt buộc/ưu tiên và bộ tiêu chí Rubric cho từng vòng); cổng tuyển dụng cho ứng viên nộp CV PDF/DOCX và tra cứu trạng thái hồ sơ; tự động trích xuất hồ sơ ứng viên, phát hiện hồ sơ nộp trùng trong kho dữ liệu cũ và xếp hạng độ khớp sơ bộ kèm bảng đối chiếu kỹ năng khớp/thiếu; bảng kéo thả chuyển vòng ứng viên và đặt lịch phỏng vấn gửi email tự động; chấm điểm phỏng vấn độc lập theo Rubric tiêu chí giữa nhiều giám khảo, tổng hợp độ đồng thuận và thống kê hiệu quả phễu tuyển dụng (tỷ lệ chuyển đổi từng vòng, thời gian tuyển trung bình). |
| Các nhóm vai trò người dùng | 04 nhóm vai trò gồm Ứng viên (xem tin tuyển dụng, nộp CV trực tuyến, tra cứu tiến trình hồ sơ), Chuyên viên Nhân sự HR (tạo tin & Rubric đánh giá, sàng lọc hồ sơ có hỗ trợ bóc tách CV, xếp lịch phỏng vấn, gửi email kết quả), Người phỏng vấn chuyên môn (chỉ xem hồ sơ được phân công và điền phiếu chấm điểm độc lập cho vòng mình phụ trách) và Trưởng phòng/Quản lý tuyển dụng (xem bảng tổng hợp điểm đa giám khảo, phê duyệt Offer và xem báo cáo phễu tuyển dụng). |
| Phạm vi dữ liệu thực nghiệm | Xây dựng bộ dữ liệu kiểm thử gồm 10-15 bản mô tả công việc (JD) ngành CNTT/Kinh doanh và 40-60 hồ sơ CV mẫu định dạng PDF/DOCX nhiều kiểu trình bày (1 cột, 2 cột, tiếng Việt, tiếng Anh với thông tin cá nhân giả lập) để đánh giá độ chính xác bóc tách và đối sánh. |
| Ngăn xếp công nghệ sử dụng | Backend sử dụng Python (FastAPI, PyMuPDF/pdfplumber, python-docx kết hợp trích xuất thực thể có cấu trúc/NLP) hoặc Node.js kết hợp dịch vụ xử lý CV Python, PostgreSQL, Frontend ReactJS/TypeScript và dịch vụ SMTP gửi email tự động. |
| Giới hạn KHÔNG làm (Tránh lan man) | Không xây dựng sàn rao vặt việc làm đa doanh nghiệp thu phí quảng cáo đại trà như VietnamWorks/TopCV; không tích hợp hệ thống gọi video phỏng vấn trực tuyến tự phát triển (chỉ đính kèm liên kết Google Meet/Teams/Zoom trong lịch hẹn). |

> **Cảnh báo ranh giới chống trùng & Rủi ro riêng bắt buộc lưu ý:** CẢNH BÁO ĐỊNH VỊ ĐÚNG ATS DOANH NGHIỆP: Đừng làm trang web rao vặt việc làm cho hàng trăm công ty đăng tin chung chung như TopCV thu nhỏ. Hãy làm sâu **Hệ thống quản trị tuyển dụng nội bộ (Applicant Tracking System)** với 2 điểm nhấn kỹ thuật ăn điểm: (1) **Bóc tách CV PDF/DOCX tiếng Việt & tiếng Anh + Chấm độ khớp JD có giải thích rõ kỹ năng đã có / kỹ năng còn thiếu (không chấm điểm hộp đen vô căn cứ)** và (2) **Hội đồng phỏng vấn chấm điểm độc lập (Blind Scorecard)** - người phỏng vấn A chưa nộp phiếu của mình thì tuyệt đối không nhìn thấy điểm của người phỏng vấn B.


### 1.4. Kịch bản Demo 60 giây kiểm chứng chiều sâu kỹ thuật trước Hội đồng bảo vệ

Hội đồng chấm ĐATN xem hàng chục bài trong một ngày. Nếu bạn chỉ mở trang Đăng nhập rồi bấm Thêm - Sửa - Xóa dữ liệu đơn giản, bài trình bày sẽ thiếu điểm nhấn kỹ thuật. Thay vì hứa hẹn suông trước khi có số đo, hãy chuẩn bị sẵn **kịch bản trình diễn kiểm chứng 60 giây** dưới đây ngay từ lúc thiết kế hệ thống (luôn kèm phương án dự phòng khi đo chưa đạt ngưỡng mục tiêu và một ca lỗi trung thực):

> **Kịch bản Demo 60 giây kiểm chứng kỹ thuật & Ca lỗi trung thực cho đề tài #364:** (1) Điều sẽ kiểm chứng trực tiếp (60 giây): Tải lên 1 tệp CV PDF thiết kế 2 cột để kiểm chứng bộ đọc khối tọa độ `PyMuPDF` tách đúng thông tin liên hệ, phát hiện hồ sơ nộp trùng và hiển thị thẻ kỹ năng Khớp/Thiếu minh bạch so với JD; sau đó mở song song 2 trình duyệt của 2 người phỏng vấn để kiểm chứng API Backend ẩn hoàn toàn điểm của người A đối với người B (kể cả trong F12 Network) cho tới khi cả hai cùng khóa phiếu. (2) Đường lui khi đo chưa đạt kỳ vọng: Báo cáo tách bạch độ chính xác trích xuất F1 trên nhóm CV 1 cột chuẩn và nhóm CV 2 cột phức tạp trên bộ 50 CV giả lập, không gộp chung để che điểm yếu bố cục lạ. (3) Ca lỗi trung thực cần chiếu kèm: Tệp CV xuất từ công cụ thiết kế đồ họa dưới dạng ảnh phẳng toàn trang (không có lớp văn bản PDF hoặc ghép icon thay chữ tiêu đề mục) khiến bộ đọc text truyền thống không tách được mục Kinh nghiệm và phải bật cảnh báo yêu cầu nhập tay/OCR.


#### 03 Việc cần nhắn xác nhận ngay với Giảng viên hướng dẫn trong tuần nộp Đề cương (14 - 15/12/2026)

1. Chốt phương pháp trích xuất và chuẩn hóa kỹ năng (kết hợp PyMuPDF/python-docx + từ điển đồng nghĩa kỹ năng + NLP/cấu trúc JSON có kiểm soát, không phụ thuộc mù quáng vào điểm số LLM tự phán).
2. Xây dựng bộ 50 mẫu CV giả lập (không dùng thông tin cá nhân nhạy cảm của người thật khi chưa xin phép) đủ cả 1 cột, 2 cột, Việt, Anh để làm tập chuẩn đánh giá.
3. Tạo kho Git và nộp đề cương đúng hạn 15/12/2026.


## PHẦN 2. HƯỚNG DẪN TỰ HỌC TĂNG TỐC ĐÚNG TRỌNG TÂM ĐỀ TÀI (HOW TO LEARN)


### 2.1. Quy tắc học nhanh 20/80: Học đến đâu dùng làm đồ án ngay đến đó

Bạn không có 3 tháng để ngồi xem hết các khóa học dài hàng chục tiếng rồi mới bắt đầu gõ code, vì từ ngày nộp đề cương (`15/12/2026`) đến ngày Khoa kiểm tra tiến độ 50-60% (`11-15/01/2027`) chỉ có **đúng 4 tuần**. Hãy học theo phương pháp **Học ngược từ đầu ra**: chỉ học đúng 04 cụm kiến thức lõi dưới đây, mỗi cụm dành 20% thời gian đọc hiểu bản chất và 80% thời gian gõ code chạy thử trên dữ liệu của đề tài.

| Chủ đề cần tự học | Bản chất dễ hiểu (Tại sao đề tài bạn cần nó?) | Đích thực hành (Làm được điều này là đủ để code đồ án) |
| --- | --- | --- |
| Học phần 1<br>**Bóc tách văn bản có bố cục từ CV PDF 2 cột & DOCX (`PyMuPDF` + `python-docx`)** | CV thiết kế 2 cột nếu đọc dòng ngang thông thường sẽ bị trộn chữ cột trái vào cột phải; đọc theo khối hộp (`blocks` sắp xếp theo tọa độ) giúp giữ nguyên từng mục Học vấn, Kinh nghiệm, Kỹ năng. | Bóc tách đúng Email/SĐT >= 92% và danh sách kỹ năng chuyên môn >= 82% trên bộ 50 CV mẫu đa bố cục. |
| Học phần 2<br>**Đối sánh hồ sơ CV với Yêu cầu công việc (Explainable JD-CV Matching)** | Chuẩn hóa từ đồng nghĩa kỹ thuật (ví dụ `ReactJS`, `React.js`, `React` quy về một mã kỹ năng; phân tách kỹ năng bắt buộc `Must-have` và kỹ năng cộng điểm `Nice-to-have`) để tính điểm khớp minh bạch. | Hiển thị thẻ đối sánh trực quan cho HR: danh sách kỹ năng khớp (màu xanh), kỹ năng thiếu (màu cam) và số năm kinh nghiệm trích xuất được. |
| Học phần 3<br>**Phễu tuyển dụng Kanban nhiều vòng & Tự động hóa lịch hẹn Email** | Quản lý vòng đời hồ sơ (`Mới nộp -> Sơ loại CV -> Làm bài Test -> Phỏng vấn chuyên môn -> Đề nghị Offer -> Tuyển dụng/Từ chối`) kèm phát hiện ứng viên cũ nộp lại. | Kéo thả chuyển vòng mượt trên giao diện, lưu vết lịch sử người chuyển và gửi email mẫu hẹn lịch phỏng vấn qua SMTP/Mailpit. |
| Học phần 4<br>**Cơ chế Chấm điểm phỏng vấn độc lập ẩn chéo (Blind Structured Scorecard)** | Mỗi vị trí tuyển dụng có bộ tiêu chí chấm điểm riêng; Backend chặn ở tầng API không trả về điểm của thành viên hội đồng khác cho tới khi chính người đang đăng nhập đã bấm 'Chốt phiếu chấm'. | Kiểm thử tự động quyền xem phiếu chấm trước và sau khi nộp, tự động cảnh báo khi 2 giám khảo chấm lệch nhau lớn. |


### 2.2. Bản đồ Công nghệ & Công cụ bạn sử dụng (Khớp Mục 5.2 Đề cương)

| Nhóm công nghệ | Công cụ / Thư viện khuyến nghị | Vai trò cụ thể trong hệ thống của bạn |
| --- | --- | --- |
| Ngôn ngữ lập trình | Python 3.11+, TypeScript/JavaScript | Xây dựng dịch vụ xử lý bóc tách CV, đối sánh JD, Backend ATS và giao diện Web |
| Cơ sở dữ liệu | PostgreSQL, Local/MinIO Storage | Lưu trữ tin tuyển dụng, hồ sơ ứng viên, Rubric chấm điểm phỏng vấn và tệp CV gốc |
| Framework/nền tảng | FastAPI, PyMuPDF (fitz), python-docx, ReactJS, Nodemailer/SMTP | Trích xuất cấu trúc CV, quản lý phễu Kanban, chấm điểm hội đồng và gửi thư hẹn lịch |
| Thiết kế/kiểm thử | Draw.io, Figma, Pytest, Postman | Thiết kế quy trình tuyển dụng, ERD, kiểm thử độ chính xác bóc tách CV và phân quyền RBAC |
| Quản lý mã nguồn | Git, GitHub | Quản lý mã nguồn dự án, bộ mẫu CV giả lập phục vụ kiểm thử và tài liệu hệ thống |


### 2.3. Bài tập khởi động 72 giờ đầu tiên (Phá băng nỗi sợ kỹ thuật)

Đừng bắt đầu đồ án bằng việc ngồi chỉnh CSS trang Đăng nhập! Ngay trong 3 ngày đầu sau khi nộp đề cương (`15 - 18/12/2026`), hãy làm xong bài tập nhỏ độc lập dưới đây. Khi bài tập này chạy ra kết quả trên màn hình, bạn đã nắm chắc 50% phần hồn kỹ thuật khó nhất của cả kỳ ĐATN:

> **Nhiệm vụ Mini-Prototype 72 giờ đầu tiên của bạn:** Chia nhỏ vừa sức trong 72 giờ đầu (15 - 18/12/2026): (Ngày 1 - Dữ liệu mẫu & chạy thông 1 luồng) Chuẩn bị 6 mẫu CV giả lập (gồm cả PDF 1 cột, PDF 2 cột và DOCX) và viết script Python dùng `PyMuPDF` (`fitz`) + `python-docx` đọc văn bản theo khối tọa độ (`blocks`); (Ngày 2 - Một phép kiểm thử) Viết hàm trích xuất Email/SĐT phát hiện hồ sơ nộp trùng và khớp thử từ điển 15 kỹ năng CNTT với 1 bản JD mẫu để in danh sách Kỹ năng khớp / Kỹ năng thiếu; (Ngày 3 - Bằng chứng Git & Video) Đẩy script + bộ test mẫu lên Git và quay video 60 giây. [Mục tiêu tuần kế tiếp 19 - 27/12/2026]: Mở rộng bộ đánh giá lên 50 CV giả lập đa bố cục và thiết kế lược đồ CSDL cho phễu Kanban + Blind Scorecard.


### 2.4. Cách đọc & Tự đối chiếu 05 Tài liệu tham khảo gốc (Mục 11 Đề cương) để viết Chương 2

Dưới đây là **05 tài liệu tham khảo học thuật và tài liệu kỹ thuật gốc từ Mục 11 Đề cương** của bạn. Trước khi đưa vào Chương 2 và Danh mục cuối quyển, bạn cần tự tra cứu mở đọc văn bản gốc của từng mục (kiểm tra lại chính xác tên tác giả, năm, tiêu đề, nơi công bố, DOI hoặc URL truy cập) để hiểu thực chất phương pháp và viết 1 đoạn tổng thuật 8 - 10 dòng theo chuẩn IEEE `[1]..[5]`:

- `[1]` I. Sommerville, "Software Engineering," 10th ed., Pearson, 2016.
- `[2]` M. A. Campion, D. K. Palmer, and J. E. Campion, "A Review of Structure in the Selection Interview," Personnel Psychology, vol. 50, no. 3, pp. 655-702, 1997.
- `[3]` Artifex Software, "PyMuPDF Documentation," https://pymupdf.readthedocs.io, truy cập ngày 13/12/2026.
- `[4]` C. D. Manning, P. Raghavan, and H. Schütze, "Introduction to Information Retrieval," Cambridge University Press, 2008.
- `[5]` OWASP Foundation, "OWASP Application Security Verification Standard (ASVS)," Version 4.0.3, https://owasp.org/www-project-application-security-verification-standard/, truy cập ngày 13/12/2026.


## PHẦN 3. HƯỚNG DẪN LÀM BÀI TỪNG BƯỚC QUA 07 CHẶNG LỘ TRÌNH K17 (HOW TO BUILD)


### 3.1. Khởi tạo cấu trúc kho Git chuẩn cho riêng đề tài của bạn

Tạo ngay kho Git trên GitHub/GitLab, mời Giảng viên hướng dẫn vào xem và tổ chức cây thư mục tách bạch rõ ràng ngay từ ngày đầu như mẫu dưới đây (nhớ tạo `.gitignore` để không đẩy `node_modules/`, `.venv/`, mật khẩu `.env` hay file dữ liệu nặng hàng GB lên Git):

**Cấu trúc thư mục kho mã nguồn chuẩn cho đề tài #364**
```text
datn-364-ats-recruitment-system/
├── backend/                 # Python FastAPI
│   ├── app/
│   │   ├── cv_parser/       # PyMuPDF block extraction, DOCX parser, dedup ứng viên
│   │   ├── jd_matcher/      # Chuẩn hóa từ điển kỹ năng & chấm độ khớp minh bạch
│   │   ├── pipeline_ats/    # Kanban vòng tuyển dụng & gửi email lịch hẹn
│   │   └── blind_scorecard/ # Phiếu chấm phỏng vấn độc lập theo tiêu chí
├── frontend/                # React + TypeScript cổng nộp CV, Kanban HR & phòng chấm PV
└── eval_cvs/                # 50 mẫu CV giả lập đa bố cục + nhãn chuẩn để đo F1 trích xuất
```


### 3.2. Luồng xử lý kỹ thuật đầu-cuối (Dùng để chia Module code & vẽ Sơ đồ Chương 3)

Khi thiết kế hệ thống ở Chương 3 và khi chia nhỏ công việc lập trình hàng tuần, hãy bám theo chuỗi 06 bước luồng dữ liệu khép kín sau đây:

- **Bước 1 (Thiết lập vị trí tuyển dụng & Rubric):** HR đăng tin tuyển dụng kèm danh sách kỹ năng bắt buộc, kỹ năng ưu tiên, trọng số sàng lọc và bộ tiêu chí chấm phỏng vấn.
- **Bước 2 (Ứng tuyển & Kiểm tra hồ sơ trùng):** Ứng viên tải lên tệp CV PDF/DOCX; hệ thống kiểm tra định dạng an toàn, bóc tách Email/SĐT để gom hoặc cảnh báo nếu ứng viên đã có hồ sơ trong kho.
- **Bước 3 (Bóc tách thực thể & Đối sánh JD minh bạch):** Mô-đun xử lý văn bản trích xuất học vấn, kinh nghiệm, kỹ năng và tính điểm khớp với JD kèm danh sách kỹ năng khớp/thiếu chi tiết.
- **Bước 4 (Điều phối phễu Kanban & Hẹn phỏng vấn):** HR lọc hồ sơ tiềm năng, kéo thẻ ứng viên sang vòng Phỏng vấn, gắn khung giờ và hội đồng 2-3 người phỏng vấn (tự động gửi email mời).
- **Bước 5 (Chấm điểm Blind Scorecard độc lập):** Từng người phỏng vấn mở hồ sơ và chấm theo phiếu tiêu chí riêng; chỉ sau khi tự khóa phiếu mới mở xem được bảng tổng hợp điểm và nhận xét của cả hội đồng.
- **Bước 6 (Quyết định Offer & Báo cáo phễu):** Chốt kết quả tuyển dụng, thống kê tỷ lệ chuyển đổi qua từng vòng và thời gian tuyển dụng trung bình (Time-to-Hire).


### 3.3. Năm phương pháp thực hiện & Chiến lược về đích an toàn trước Tết

1. **Trích xuất văn bản đa bố cục và chuẩn hóa thông tin CV:** Sử dụng PyMuPDF theo khối tọa độ khung văn bản (block layout) cho tệp PDF 2 cột và python-docx cho tệp Word nhằm tránh trộn lẫn dòng giữa hai cột, sau đó rút trích thông tin liên hệ, kỹ năng kỹ thuật và kinh nghiệm theo lược đồ JSON chuẩn.
2. **Đối sánh JD - CV minh bạch không hộp đen:** Tách điểm phù hợp thành các thành phần tường minh có trọng số cấu hình được (Tỷ lệ khớp kỹ năng bắt buộc, Kỹ năng cộng thêm, Số năm kinh nghiệm/Trình độ học vấn và Độ tương đồng ngữ nghĩa mô tả dự án), hiển thị trực quan thẻ xanh/vàng trên màn hình HR; quyết định loại hay duyệt luôn do con người kiểm soát.
3. **Thiết kế cơ chế chấm phỏng vấn mù chống thiên kiến (Blind Scorecard):** Trong cùng một vòng phỏng vấn có 2-3 giám khảo, hệ thống khóa không cho giám khảo A nhìn thấy điểm và nhận xét của giám khảo B cho đến khi chính giám khảo A bấm hoàn tất nộp phiếu đánh giá của mình.
4. **Quản lý phễu ứng viên và tự động hóa giao tiếp:** Thiết kế luồng chuyển vòng trên bảng Kanban gắn với các mẫu email tự động (xác nhận nhận hồ sơ, mời phỏng vấn kèm tệp lịch .ics, thư cảm ơn hoặc thư mời nhận việc) có bước xem trước xác nhận từ HR trước khi gửi.
5. **Kiểm thử độ chính xác trích xuất và bảo mật dữ liệu cá nhân:** Đo Precision/Recall trích xuất trường thông tin trên tập 50 CV mẫu và kiểm thử chặt chẽ phân quyền để người phỏng vấn phòng ban A không thể truy cập hồ sơ lương/CV ứng viên phòng ban B.

> **Chiến lược phân bổ sức lực theo lịch Tết Đinh Mùi (Mùng 1 Tết: 06/02/2027):** Nộp đề cương ngày 15/12/2026; hoàn thành khung quy trình tuyển dụng nhiều vòng và mô-đun đọc PDF/DOCX bóc tách kỹ năng đối sánh JD đạt mốc kiểm tra tiến độ 50-60% (11-15/01/2027); hoàn thiện bảng Kanban và chấm phỏng vấn độc lập Blind Scorecard trước Tết (31/01/2027), đo thực nghiệm trên 50 CV đa bố cục trước hạn nộp Khoa kiểm soát chất lượng 22/02/2027.


### 3.4. Bảng kế hoạch tác chiến 07 chặng theo ngày thực tế & Sản phẩm bàn giao

| Chặng & Mốc ngày K17 | Công việc cụ thể bạn cần làm trong chặng | Sản phẩm đầu ra kiểm chứng |
| --- | --- | --- |
| 01-15/12/2026<br>Khởi động & Đề cương | Khảo sát quy trình ATS doanh nghiệp, chốt kiến trúc bóc tách CV + Blind Scorecard và khởi tạo kho Git; hoàn thiện và nộp Đề cương ĐATN đúng hạn 15/12/2026 | Đề cương ĐATN nộp Khoa (15/12/2026), sơ đồ quy trình phễu tuyển dụng và kho Git |
| 16-27/12/2026<br>Phân tích & Dữ liệu | Tạo bộ 50 CV giả lập đa bố cục + 10 JD mẫu, phân tích đặc tả yêu cầu 4 vai trò và viết Chương 1, Chương 2 | Tài liệu SRS, bộ dữ liệu CV/JD kiểm thử và bản thảo Chương 1-2 |
| 28/12-15/01/2027<br>Kiểm tra 50-60% | Thiết kế CSDL, xây dựng mô-đun đọc PDF/DOCX bóc tách thông tin, phát hiện trùng hồ sơ và chấm độ khớp JD; báo cáo kiểm tra tiến độ 50-60% của Khoa (11-15/01/2027) | Bản thiết kế hệ thống (Chương 3) và dịch vụ phân tích đối sánh CV chạy thật (đạt mốc kiểm tra tiến độ 50-60% ngày 11-15/01/2027) |
| 16-31/01/2027<br>Hoàn thiện MVP | Xây dựng cổng ứng tuyển, bảng Kanban chuyển vòng, đặt lịch phỏng vấn gửi email và phân hệ chấm Blind Scorecard; đóng băng tính năng lõi trước kỳ nghỉ Tết Nguyên đán | Phiên bản MVP hoàn chỉnh toàn bộ vòng đời tuyển dụng và đánh giá ứng viên |
| 01-15/02/2027<br>Thực nghiệm & Báo cáo | Đo độ chính xác trích xuất trên 50 CV mẫu, kiểm thử phân quyền bảo mật hồ sơ và viết Chương 4, Chương 5 | Bảng số liệu đánh giá bóc tách CV, biên bản kiểm thử và bản thảo Chương 4-5 |
| 16/02-02/03/2027<br>Kiểm soát & Nộp | Hoàn thiện Dashboard báo cáo hiệu quả phễu tuyển dụng, tối ưu màn hình xem CV song song phiếu chấm và quyển báo cáo; nộp đồ án về Khoa kiểm soát chất lượng (22/02/2027) và nộp chính thức (22/02-02/03/2027) | Hệ thống ổn định và quyển báo cáo hoàn chỉnh; hồ sơ nộp Khoa kiểm soát chất lượng (22/02/2027) và nộp chính thức Nhà trường (22/02-02/03/2027) |
| 03-08/03/2027<br>Bảo vệ & Hoàn thiện | Chuẩn bị slide thuyết trình, quay video demo toàn trình tuyển dụng; bảo vệ ĐATN trước Hội đồng (03/03-08/03/2027) và kiểm soát chất lượng, chỉnh sửa hoàn thiện theo góp ý Hội đồng trong vòng 07 ngày sau bảo vệ | Slide bảo vệ, video demo 90 giây; bảo vệ ĐATN (03/03-08/03/2027) và hồ sơ hoàn thiện trong vòng 07 ngày sau bảo vệ |


#### Danh mục trọn bộ 05 gói sản phẩm bạn cần có khi nộp cuối kỳ (22/02/2027)

- **Kho mã nguồn (Git):** Kho mã nguồn hoàn chỉnh của hệ thống quản lý tuyển dụng ATS và mô-đun phân tích đối sánh CV trên GitHub.
- **Phần mềm / Hệ thống chạy thật:** Hệ thống Web hỗ trợ tuyển dụng và quản lý đánh giá ứng viên vận hành đầy đủ từ cổng nộp CV, sàng lọc thông minh đến chấm phỏng vấn hội đồng và báo cáo phễu.
- **Bộ dữ liệu thực nghiệm tái lập:** Bộ dữ liệu kiểm thử gồm 10-15 JD vị trí việc làm và 50 hồ sơ CV giả lập đa định dạng/bố cục kèm nhãn thông tin chuẩn.
- **Hồ sơ số liệu đo kiểm định lượng:** Bảng số liệu đánh giá độ chính xác bóc tách thông tin CV, kết quả đối sánh xếp hạng ứng viên và biên bản kiểm thử quy trình chấm điểm hội đồng độc lập.
- **Tài liệu bảo vệ & Demo dự phòng:** Slide thuyết trình bảo vệ và kịch bản demo trực tiếp từ lúc tải lên tệp CV PDF 2 cột tới lúc hội đồng nộp phiếu chấm và phê duyệt tuyển dụng.


## PHẦN 4. KỊCH BẢN ĐO THỰC NGHIỆM ĐỊNH LƯỢNG & VIẾT QUYỂN BÁO CÁO 05 CHƯƠNG


### 4.1. Bảng giải mã 05 Tiêu chí đánh giá định lượng (Khớp 100% Mục 8 Đề cương)

Để Chương 4 của bạn thuyết phục hoàn toàn Giảng viên phản biện và Hội đồng, bạn bắt buộc phải tự chạy script đo đạc trên sản phẩm thật và lập bảng báo cáo đầy đủ **05 tiêu chí định lượng** dưới đây (tuyệt đối không đoán mò hay tự điền con số không có log kiểm chứng):

| Tiêu chí nghiệm thu | Cách đo cụ thể, cỡ mẫu N và ngưỡng mục tiêu cần kiểm chứng |
| --- | --- |
| Tiêu chí 1<br>**Độ chính xác bóc tách và phát hiện trùng hồ sơ CV** | Trích xuất đúng >= 90% thông tin liên hệ (Email, SĐT) và >= 80% danh mục kỹ năng chuyên môn từ các tệp PDF/DOCX văn bản chuẩn (kể cả bố cục 2 cột); phát hiện chính xác ứng viên đã từng tồn tại trong kho dữ liệu. |
| Tiêu chí 2<br>**Tính minh bạch của bộ chấm độ khớp JD - CV** | Hiển thị rõ ràng từng tiêu chí/kỹ năng đã khớp và còn thiếu kèm điểm thành phần theo trọng số cấu hình của HR, cho phép HR lọc và ghi đè quyết định sàng lọc dễ dàng. |
| Tiêu chí 3<br>**Tính khách quan của quy trình chấm điểm phỏng vấn** | Đảm bảo 100% người phỏng vấn không thể xem điểm và nhận xét của thành viên khác cùng vòng trước khi hoàn tất nộp phiếu chấm của chính mình; tự động cảnh báo khi điểm đánh giá giữa các giám khảo lệch nhau lớn. |
| Tiêu chí 4<br>**Mức độ hoàn thiện luồng điều phối tuyển dụng và hiệu năng** | Vận hành trơn tru bảng phễu ứng viên qua các vòng, đặt lịch phỏng vấn, gửi email theo mẫu; thời gian bóc tách và chấm độ khớp một tệp CV PDF/DOCX đạt phân vị p95 <= 2,5 giây trên bộ N = 50 hồ sơ thử nghiệm. |
| Tiêu chí 5<br>**Bảo mật dữ liệu hồ sơ cá nhân** | Phân quyền chặt chẽ quyền truy cập tệp CV gốc và mức lương đề xuất theo đúng vai trò (Ứng viên, Người phỏng vấn được gán, HR, Quản lý phê duyệt). |

> **Bí quyết viết mục 'Phân tích sai số & Trường hợp biên' ở cuối Chương 4 thuyết phục Hội đồng:** Sau khi trình bày bảng kết quả đo thực tế (kể cả khi có chỉ số đạt ngưỡng và chỉ số chưa đạt kỳ vọng ban đầu), hãy dành riêng 2 - 3 trang cuối Chương 4 tạo tiểu mục '4.x. Phân tích các trường hợp lỗi và giới hạn thực nghiệm'. Chọn ra 3 - 5 ca cụ thể mà hệ thống của bạn xử lý chưa tốt hoặc bị chậm, chèn hình chụp/log thật và giải thích rõ nguyên nhân kỹ thuật. Các thầy cô phản biện rất trân trọng sinh viên hiểu rõ giới hạn công nghệ của mình thay vì tô hồng kết quả 100%!


### 4.2. Khung dàn ý chi tiết Quyển báo cáo 05 Chương may đo riêng cho đề tài của bạn

Hãy viết báo cáo theo phương pháp **cuốn chiếu** (xong thiết kế tuần nào viết ngay Chương 1 - 3 tuần đó, giữa tháng 02/2027 chạy xong benchmark là điền số thật vào Chương 4 - 5 để kịp nộp Khoa kiểm soát chất lượng ngày `22/02/2027`):

| Tên chương | Dung lượng gợi ý | Nội dung trọng tâm bắt buộc triển khai trong chương |
| --- | --- | --- |
| **Chương 1. Giới thiệu đề tài** | 6 - 9 trang | Bối cảnh quản trị tuyển dụng doanh nghiệp, hạn chế của sàng lọc CV thủ công và chấm phỏng vấn thiếu chuẩn hóa, mục tiêu, phạm vi và phương pháp. |
| **Chương 2. Cơ sở lý thuyết và các công trình liên quan** | 10 - 14 trang | Mô hình hệ thống quản lý ứng viên (ATS), phương pháp đánh giá phỏng vấn theo Rubric cấu trúc, kỹ thuật trích xuất bố cục tài liệu PDF/DOCX và đối sánh văn bản. |
| **Chương 3. Phân tích và thiết kế hệ thống** | 15 - 22 trang | Phân tích yêu cầu 04 vai trò, thiết kế luồng trạng thái ứng viên, lược đồ CSDL, thuật toán đối sánh JD - CV giải thích được và cơ chế Blind Scorecard. |
| **Chương 4. Xây dựng hệ thống và thực nghiệm** | 16 - 22 trang | Hiện thực hóa cổng tuyển dụng, mô-đun xử lý CV, phễu Kanban, hội đồng chấm điểm và kết quả thực nghiệm độ chính xác bóc tách - đối sánh hồ sơ. |
| **Chương 5. Đánh giá kết quả và kết luận** | 3 - 5 trang | Đánh giá giá trị ứng dụng thực tế cho bộ phận nhân sự, giới hạn với CV dạng ảnh quét và hướng tích hợp OCR nâng cao. |


#### Checklist 06 điều kiện bắt buộc để được GVHD ký duyệt qua cổng Kiểm soát chất lượng (22/02/2027)

- **1. Lịch sử Git minh bạch:** Có commit trải đều qua các tuần từ tháng 12/2026 đến tháng 02/2027 (không phải kho rỗng đẩy 1 cục sát ngày nộp).
- **2. Sản phẩm chạy thật khớp Đề cương:** Toàn bộ tính năng thuộc `[Lõi MVP bắt buộc]` hoạt động trơn tru, dữ liệu hiển thị tiếng Việt nghiêm túc, không lỗi `500`.
- **3. Số liệu Chương 4 có tệp CSV/log gốc đối chứng:** Mọi bảng số liệu độ trễ `p95`, độ chính xác `F1/RMSE/FAR/Recall/k6` đều chạy ra từ script thật trong thư mục `benchmarks/`.
- **4. Trích dẫn tài liệu có đối chứng trực tiếp:** Danh mục tài liệu tham khảo chuẩn IEEE, sinh viên tự mở đọc kiểm tra được từng bài báo/tài liệu gốc (tác giả, năm, tiêu đề, DOI/URL), không có nguồn do AI tự bịa.
- **5. Hình vẽ và Bảng biểu sắc nét:** Sơ đồ Use Case, Kiến trúc, Sequence, ERD vẽ rõ chữ, đánh số tự động chuẩn quy định Khoa CNTT Đại Nam.
- **6. Tệp `README.md` tái lập rõ ràng:** Có hướng dẫn từng bước cài đặt môi trường, biến `.env.example`, dữ liệu mẫu và lệnh khởi chạy.


## PHẦN 5. BỘ HỒ SƠ NGỮ CẢNH & 08 CÂU LỆNH ĐƯA VÀO AI HỖ TRỢ LÀM XONG BÀI


### 5.1. Hướng dẫn 2 phút biến ChatGPT / Claude / Gemini / Cursor thành Trợ giảng riêng của bạn

Nếu bạn chỉ mở ChatGPT lên và gõ cộc lốc *'Code cho tôi đề tài...'*, AI sẽ sinh ra một mớ code chung chung lạc hậu, sai phạm vi đề cương và khi Hội đồng hỏi bạn sẽ không trả lời được. Ngược lại, khi bạn nạp **Khối Hồ sơ Ngữ cảnh Đề tài** dưới đây (hoặc đính kèm thẳng tệp `.md`/`.pdf` của cuốn Cẩm nang này) vào đầu cuộc trò chuyện, AI sẽ hiểu chính xác 100% yêu cầu của thầy hướng dẫn và dẫn dắt bạn học - làm từng bước đến khi hoàn thành!

> **Ba điều CẤM TUYỆT ĐỐI khi dùng AI làm ĐATN:** (1) CẤM bảo AI tự bịa bảng số liệu thực nghiệm Chương 4 (hãy nhờ AI viết script đo kiểm rồi bạn tự bấm chạy trên máy thật lấy số thật!); (2) CẤM bảo AI tự nghĩ thêm danh sách tài liệu tham khảo mà bạn không tự mở link kiểm tra có bài báo đó thật hay không; (3) CẤM copy-paste khối code mà bạn chưa hiểu luồng chạy (luôn bắt AI giải thích từng hàm để bạn làm chủ 100% khi vấn đáp).

**KHỐI NGỮ CẢNH GỐC (Copy khối này dán mở đầu cuộc trò chuyện AI hoặc lưu thành file DATN_CONTEXT.md trong kho Git)**
```text
=== HỒ SƠ NGỮ CẢNH ĐATN (PROJECT CONTEXT PACK) - MÃ #364 ===
- Trường/Khoa: Khoa Công nghệ thông tin - Trường Đại học Đại Nam (Khóa K17, 2026-2027)
- Sinh viên: Nguyễn Đình Bảo Linh; MSSV: 1771020417; Lớp: CNTT 17-09; Tổ 4: Phần mềm Doanh nghiệp, TMĐT, Sự kiện & BI
- Giảng viên hướng dẫn: ThS. Lê Thái Bảo
- Tên đề tài (VI): Xây dựng hệ thống hỗ trợ tuyển dụng và quản lý đánh giá ứng viên
- Tên đề tài (EN): Building a Recruitment Support and Candidate Evaluation Management System (ATS)
- Mục tiêu tổng quát: Xây dựng hoàn chỉnh hệ thống Web hỗ trợ quản lý quy trình tuyển dụng nội bộ doanh nghiệp (ATS), tích hợp bóc tách thông tin CV tự động để đối sánh minh bạch với yêu cầu công việc và quản lý chấm điểm đánh giá ứng viên khách quan qua các vòng phỏng vấn.
- Phạm vi nghiệp vụ & Lõi MVP: Thực hiện khép kín quy trình tuyển dụng của một doanh nghiệp: quản lý đợt và vị trí tuyển dụng (kèm trọng số kỹ năng bắt buộc/ưu tiên và bộ tiêu chí Rubric cho từng vòng); cổng tuyển dụng cho ứng viên nộp CV PDF/DOCX và tra cứu trạng thái hồ sơ; tự động trích xuất hồ sơ ứng viên, phát hiện hồ sơ nộp trùng trong kho dữ liệu cũ và xếp hạng độ khớp sơ bộ kèm bảng đối chiếu kỹ năng khớp/thiếu; bảng kéo thả chuyển vòng ứng viên và đặt lịch phỏng vấn gửi email tự động; chấm điểm phỏng vấn độc lập theo Rubric tiêu chí giữa nhiều giám khảo, tổng hợp độ đồng thuận và thống kê hiệu quả phễu tuyển dụng (tỷ lệ chuyển đổi từng vòng, thời gian tuyển trung bình).
- Vai trò người dùng: 04 nhóm vai trò gồm Ứng viên (xem tin tuyển dụng, nộp CV trực tuyến, tra cứu tiến trình hồ sơ), Chuyên viên Nhân sự HR (tạo tin & Rubric đánh giá, sàng lọc hồ sơ có hỗ trợ bóc tách CV, xếp lịch phỏng vấn, gửi email kết quả), Người phỏng vấn chuyên môn (chỉ xem hồ sơ được phân công và điền phiếu chấm điểm độc lập cho vòng mình phụ trách) và Trưởng phòng/Quản lý tuyển dụng (xem bảng tổng hợp điểm đa giám khảo, phê duyệt Offer và xem báo cáo phễu tuyển dụng).
- Phạm vi dữ liệu: Xây dựng bộ dữ liệu kiểm thử gồm 10-15 bản mô tả công việc (JD) ngành CNTT/Kinh doanh và 40-60 hồ sơ CV mẫu định dạng PDF/DOCX nhiều kiểu trình bày (1 cột, 2 cột, tiếng Việt, tiếng Anh với thông tin cá nhân giả lập) để đánh giá độ chính xác bóc tách và đối sánh.
- Ngăn xếp công nghệ khóa cứng: Backend sử dụng Python (FastAPI, PyMuPDF/pdfplumber, python-docx kết hợp trích xuất thực thể có cấu trúc/NLP) hoặc Node.js kết hợp dịch vụ xử lý CV Python, PostgreSQL, Frontend ReactJS/TypeScript và dịch vụ SMTP gửi email tự động.
- Giới hạn KHÔNG thực hiện: Không xây dựng sàn rao vặt việc làm đa doanh nghiệp thu phí quảng cáo đại trà như VietnamWorks/TopCV; không tích hợp hệ thống gọi video phỏng vấn trực tuyến tự phát triển (chỉ đính kèm liên kết Google Meet/Teams/Zoom trong lịch hẹn).
- Cảnh báo ranh giới bắt buộc: CẢNH BÁO ĐỊNH VỊ ĐÚNG ATS DOANH NGHIỆP: Đừng làm trang web rao vặt việc làm cho hàng trăm công ty đăng tin chung chung như TopCV thu nhỏ. Hãy làm sâu **Hệ thống quản trị tuyển dụng nội bộ (Applicant Tracking System)** với 2 điểm nhấn kỹ thuật ăn điểm: (1) **Bóc tách CV PDF/DOCX tiếng Việt & tiếng Anh + Chấm độ khớp JD có giải thích rõ kỹ năng đã có / kỹ năng còn thiếu (không chấm điểm hộp đen vô căn cứ)** và (2) **Hội đồng phỏng vấn chấm điểm độc lập (Blind Scorecard)** - người phỏng vấn A chưa nộp phiếu của mình thì tuyệt đối không nhìn thấy điểm của người phỏng vấn B.
- Lộ trình mốc cứng K17: Nộp đề cương 15/12/2026 -> Kiểm tra 50-60% ngày 11-15/01/2027 -> Khóa 100% code Lõi MVP trước Tết 31/01/2027 -> Đo thực nghiệm 01-15/02/2027 -> Nộp QC Khoa 22/02/2027 -> Bảo vệ 03-08/03/2027 (+07 ngày hoàn thiện).
- 05 Tiêu chí đánh giá định lượng bắt buộc (Mục 8 Đề cương):
  - Độ chính xác bóc tách và phát hiện trùng hồ sơ CV: Trích xuất đúng >= 90% thông tin liên hệ (Email, SĐT) và >= 80% danh mục kỹ năng chuyên môn từ các tệp PDF/DOCX văn bản chuẩn (kể cả bố cục 2 cột); phát hiện chính xác ứng viên đã từng tồn tại trong kho dữ liệu.
  - Tính minh bạch của bộ chấm độ khớp JD - CV: Hiển thị rõ ràng từng tiêu chí/kỹ năng đã khớp và còn thiếu kèm điểm thành phần theo trọng số cấu hình của HR, cho phép HR lọc và ghi đè quyết định sàng lọc dễ dàng.
  - Tính khách quan của quy trình chấm điểm phỏng vấn: Đảm bảo 100% người phỏng vấn không thể xem điểm và nhận xét của thành viên khác cùng vòng trước khi hoàn tất nộp phiếu chấm của chính mình; tự động cảnh báo khi điểm đánh giá giữa các giám khảo lệch nhau lớn.
  - Mức độ hoàn thiện luồng điều phối tuyển dụng và hiệu năng: Vận hành trơn tru bảng phễu ứng viên qua các vòng, đặt lịch phỏng vấn, gửi email theo mẫu; thời gian bóc tách và chấm độ khớp một tệp CV PDF/DOCX đạt phân vị p95 <= 2,5 giây trên bộ N = 50 hồ sơ thử nghiệm.
  - Bảo mật dữ liệu hồ sơ cá nhân: Phân quyền chặt chẽ quyền truy cập tệp CV gốc và mức lương đề xuất theo đúng vai trò (Ứng viên, Người phỏng vấn được gán, HR, Quản lý phê duyệt).
- 05 Tài liệu tham khảo gốc từ Mục 11 Đề cương (sinh viên tự mở đối chiếu văn bản gốc khi trích dẫn):
  [1] I. Sommerville, "Software Engineering," 10th ed., Pearson, 2016.
  [2] M. A. Campion, D. K. Palmer, and J. E. Campion, "A Review of Structure in the Selection Interview," Personnel Psychology, vol. 50, no. 3, pp. 655-702, 1997.
  [3] Artifex Software, "PyMuPDF Documentation," https://pymupdf.readthedocs.io, truy cập ngày 13/12/2026.
  [4] C. D. Manning, P. Raghavan, and H. Schütze, "Introduction to Information Retrieval," Cambridge University Press, 2008.
  [5] OWASP Foundation, "OWASP Application Security Verification Standard (ASVS)," Version 4.0.3, https://owasp.org/www-project-application-security-verification-standard/, truy cập ngày 13/12/2026.
===============================================================
```


### 5.2. Trọn bộ 08 Câu lệnh AI (Mega-Prompts) cá nhân hóa riêng cho đề tài #364

**PROMPT #01 (Tuần 1 - 2): Học nhanh bản chất & Tự tay code xong Mini-Prototype 72 giờ**
```text
Tôi là Nguyễn Đình Bảo Linh (MSSV 1771020417), đang thực hiện ĐATN đề tài: "Xây dựng hệ thống hỗ trợ tuyển dụng và quản lý đánh giá ứng viên".
Tôi đã cung cấp Hồ sơ ngữ cảnh ĐATN mã #364 ở trên. Bạn hãy đóng vai Giảng viên hướng dẫn kỹ thuật đồng hành cùng tôi.
Nguyên tắc bất khả xâm phạm: Bám sát 100% ngăn xếp (Backend sử dụng Python (FastAPI, PyMuPDF/pdfplumber, python-docx kết hợp trích xuất thực thể có cấu trúc/NLP) hoặc Node.js kết hợp dịch vụ xử lý CV Python, PostgreSQL, Frontend ReactJS/TypeScript và dịch vụ SMTP gửi email tự động.), tuân thủ ranh giới chống trùng, KHÔNG BAO GIỜ tự bịa số liệu thực nghiệm hay tài liệu tham khảo ảo, và luôn giải thích dễ hiểu cho sinh viên đại học.

Việc đầu tiên hôm nay:
1. Giải thích cho tôi bằng ngôn ngữ bình dân dễ hiểu nhất 4 chủ đề cốt lõi tôi cần nắm của đề tài này.
2. Lập lịch tự học & thực hành chi tiết trong 7 ngày tới (mỗi ngày 3-4 giờ).
3. Hướng dẫn từng bước (kèm code mẫu chạy được ngay và giải thích từng đoạn) để tôi hoàn thành 'Bài tập khởi động 72 giờ': Chia nhỏ vừa sức trong 72 giờ đầu (15 - 18/12/2026): (Ngày 1 - Dữ liệu mẫu & chạy thông 1 luồng) Chuẩn bị 6 mẫu CV giả lập (gồm cả PDF 1 cột, PDF 2 cột và DOCX) và viết script Python dùng `PyMuPDF` (`fitz`) + `python-docx` đọc văn bản theo khối tọa độ (`blocks`); (Ngày 2 - Một phép kiểm thử) Viết hàm trích xuất Email/SĐT phát hiện hồ sơ nộp trùng và khớp thử từ điển 15 kỹ năng CNTT với 1 bản JD mẫu để in danh sách Kỹ năng khớp / Kỹ năng thiếu; (Ngày 3 - Bằng chứng Git & Video) Đẩy script + bộ test mẫu lên Git và quay video 60 giây. [Mục tiêu tuần kế tiếp 19 - 27/12/2026]: Mở rộng bộ đánh giá lên 50 CV giả lập đa bố cục và thiết kế lược đồ CSDL cho phễu Kanban + Blind Scorecard.
```

**PROMPT #02 (Tuần 2 - 3): Thiết kế Kiến trúc, Lược đồ dữ liệu & API chuẩn Chương 3**
```text
Dựa trên Hồ sơ ngữ cảnh ĐATN mã #364 ("Xây dựng hệ thống hỗ trợ tuyển dụng và quản lý đánh giá ứng viên"), hãy giúp tôi thiết kế chuẩn chỉnh tầng Kiến trúc và Dữ liệu để vừa làm khung code chuẩn vừa đưa vào Chương 3 báo cáo:
1. Xuất sơ đồ Kiến trúc hệ thống và sơ đồ ERD bằng mã Mermaid bám đúng 6 bước luồng xử lý của đề tài.
2. Thiết kế chi tiết lược đồ dữ liệu / CSDL chuẩn hóa cho các vai trò (04 nhóm vai trò gồm Ứng viên (xem tin tuyển dụng, nộp CV trực tuyến, tra cứu tiến trình hồ sơ), Chuyên viên Nhân sự HR (tạo tin & Rubric đánh giá, sàng lọc hồ sơ có hỗ trợ bóc tách CV, xếp lịch phỏng vấn, gửi email kết quả), Người phỏng vấn chuyên môn (chỉ xem hồ sơ được phân công và điền phiếu chấm điểm độc lập cho vòng mình phụ trách) và Trưởng phòng/Quản lý tuyển dụng (xem bảng tổng hợp điểm đa giám khảo, phê duyệt Offer và xem báo cáo phễu tuyển dụng).): ghi rõ tên bảng, cột, kiểu dữ liệu, khóa chính/khóa ngoại, ràng buộc toàn vẹn và các Index tối ưu hiệu năng.
3. Đặc tả 6-8 API hoặc giao diện mô-đun quan trọng nhất của Lõi MVP (Input, Output, mã lỗi ngoại lệ).
4. Kiểm tra chéo xem thiết kế trên đã giải quyết triệt để cảnh báo rủi ro riêng của đề tài chưa.
```

**PROMPT #03 (Chặng 28/12 - 15/01/2027): Code luồng kỹ thuật lõi vượt mốc Kiểm tra 50-60% của Khoa**
```text
Tôi đang làm chặng nước rút chuẩn bị cho đợt Kiểm tra tiến độ 50-60% cấp Khoa (11 - 15/01/2027) của đề tài "Xây dựng hệ thống hỗ trợ tuyển dụng và quản lý đánh giá ứng viên".
Mục tiêu chặng này trong kế hoạch của tôi là: "Thiết kế CSDL, xây dựng mô-đun đọc PDF/DOCX bóc tách thông tin, phát hiện trùng hồ sơ và chấm độ khớp JD; báo cáo kiểm tra tiến độ 50-60% của Khoa (11-15/01/2027)".
Hãy hướng dẫn tôi triển khai theo chiến thuật Walking Skeleton:
1. Chia phần kỹ thuật lõi khó nhất này thành các file/hàm cụ thể khớp với cấu trúc thư mục Git của đề tài #364.
2. Viết mã nguồn sạch, rõ ràng, có bắt lỗi ngoại lệ và chú thích tiếng Việt dễ hiểu cho từng hàm cốt lõi.
3. Viết sẵn lệnh kiểm thử (Pytest / script test / cURL) để tôi tự chạy kiểm chứng trên máy và quay video demo 60-90 giây nộp báo cáo Chủ Nhật tuần này.
4. Đặt cho tôi 3 câu hỏi kiểm tra hiểu bài về chính đoạn code vừa viết.
```

**PROMPT #04 (Chặng 16 - 31/01/2027): Soát lỗi bảo mật/biên, chuẩn bị Demo Wow-Factor & Đóng băng MVP trước Tết**
```text
[ĐIỀU KIỆN CHẶN BẮT BUỘC]: Nếu phần mã nguồn bên dưới vẫn còn chuỗi giữ chỗ `[DÁN CODE CỦA BẠN VÀO ĐÂY]` hoặc bị bỏ trống, bạn PHẢI DỪNG LẠI NGAY, không suy đoán mã nguồn và yêu cầu tôi dán đúng file/hàm thực tế cần kiểm tra.

Tôi chuẩn bị đến mốc Đóng băng 100% mã nguồn Lõi MVP trước Tết Nguyên đán (31/01/2027) cho đề tài "Xây dựng hệ thống hỗ trợ tuyển dụng và quản lý đánh giá ứng viên".
Dưới đây là mã nguồn mô-đun xử lý chính tôi đã viết:
[DÁN CODE CỦA BẠN VÀO ĐÂY]

Hãy đóng vai Kỹ sư Senior QA & Bảo mật soi thật kỹ giúp tôi:
1. Đoạn code trên có nguy cơ gặp lỗi gì khi chạy thực tế (tranh chấp đồng thời, rò rỉ dữ liệu test, nghẽn bộ nhớ, rớt mạng, lỗi phân quyền hoặc dữ liệu đầu vào dị biệt)?
2. Làm sao hoàn thiện mô-đun này để tôi thực hiện trung thực 'Kịch bản Demo 60 giây kiểm chứng kỹ thuật': (1) Điều sẽ kiểm chứng trực tiếp (60 giây): Tải lên 1 tệp CV PDF thiết kế 2 cột để kiểm chứng bộ đọc khối tọa độ `PyMuPDF` tách đúng thông tin liên hệ, phát hiện hồ sơ nộp trùng và hiển thị thẻ kỹ năng Khớp/Thiếu minh bạch so với JD; sau đó mở song song 2 trình duyệt của 2 người phỏng vấn để kiểm chứng API Backend ẩn hoàn toàn điểm của người A đối với người B (kể cả trong F12 Network) cho tới khi cả hai cùng khóa phiếu. (2) Đường lui khi đo chưa đạt kỳ vọng: Báo cáo tách bạch độ chính xác trích xuất F1 trên nhóm CV 1 cột chuẩn và nhóm CV 2 cột phức tạp trên bộ 50 CV giả lập, không gộp chung để che điểm yếu bố cục lạ. (3) Ca lỗi trung thực cần chiếu kèm: Tệp CV xuất từ công cụ thiết kế đồ họa dưới dạng ảnh phẳng toàn trang (không có lớp văn bản PDF hoặc ghép icon thay chữ tiêu đề mục) khiến bộ đọc text truyền thống không tách được mục Kinh nghiệm và phải bật cảnh báo yêu cầu nhập tay/OCR.
3. Viết bản code cải tiến và 5 bài test tự động kiểm tra các tình huống biên khắc nghiệt nhất.
```

**PROMPT #05 (Chặng 01 - 15/02/2027): Sinh Script đo thực nghiệm định lượng đúng 05 tiêu chí Mục 8 Đề cương**
```text
Tôi đang ở Chặng 5 (01 - 15/02/2027) của đề tài "Xây dựng hệ thống hỗ trợ tuyển dụng và quản lý đánh giá ứng viên" để đo kiểm thực nghiệm định lượng đưa vào Chương 4.
Hãy bám sát đúng 05 Tiêu chí đánh giá Mục 8 trong Hồ sơ ngữ cảnh mã #364 của tôi:
  - Độ chính xác bóc tách và phát hiện trùng hồ sơ CV: Trích xuất đúng >= 90% thông tin liên hệ (Email, SĐT) và >= 80% danh mục kỹ năng chuyên môn từ các tệp PDF/DOCX văn bản chuẩn (kể cả bố cục 2 cột); phát hiện chính xác ứng viên đã từng tồn tại trong kho dữ liệu.
  - Tính minh bạch của bộ chấm độ khớp JD - CV: Hiển thị rõ ràng từng tiêu chí/kỹ năng đã khớp và còn thiếu kèm điểm thành phần theo trọng số cấu hình của HR, cho phép HR lọc và ghi đè quyết định sàng lọc dễ dàng.
  - Tính khách quan của quy trình chấm điểm phỏng vấn: Đảm bảo 100% người phỏng vấn không thể xem điểm và nhận xét của thành viên khác cùng vòng trước khi hoàn tất nộp phiếu chấm của chính mình; tự động cảnh báo khi điểm đánh giá giữa các giám khảo lệch nhau lớn.
  - Mức độ hoàn thiện luồng điều phối tuyển dụng và hiệu năng: Vận hành trơn tru bảng phễu ứng viên qua các vòng, đặt lịch phỏng vấn, gửi email theo mẫu; thời gian bóc tách và chấm độ khớp một tệp CV PDF/DOCX đạt phân vị p95 <= 2,5 giây trên bộ N = 50 hồ sơ thử nghiệm.
  - Bảo mật dữ liệu hồ sơ cá nhân: Phân quyền chặt chẽ quyền truy cập tệp CV gốc và mức lương đề xuất theo đúng vai trò (Ứng viên, Người phỏng vấn được gán, HR, Quản lý phê duyệt).

Yêu cầu:
1. Viết trọn bộ script đo kiểm tự động (Python / k6 / shell, tự khởi tạo thư mục `benchmarks/` trước khi ghi file) để tôi chạy trực tiếp trên thiết bị thật của tôi, tự tính toán chính xác các chỉ số trên (bao gồm cả đối sánh với Baseline và phân vị độ trễ p50/p95 trên cỡ mẫu N quy định) và lưu ra tệp CSV + biểu đồ PNG sắc nét.
2. Hướng dẫn tôi cách ghi nhận đầy đủ thông số phần cứng/môi trường đo để báo cáo đạt chuẩn tái lập khoa học.
TUYỆT ĐỐI KHÔNG tự bịa ra bất kỳ con số kết quả giả nào; chỉ sinh mã lệnh đo đạc để tôi tự chạy lấy số liệu thật.
```

**PROMPT #06 (Viết cuốn chiếu): Hỗ trợ biên soạn Chương 1, Chương 2, Chương 3 khớp code thật & 05 nguồn chuẩn**
```text
[ĐIỀU KIỆN CHẶN BẮT BUỘC]: Trước khi viết, hãy kiểm tra xem tôi đã điền rõ số Chương (1, 2 hoặc 3) và đã dán lược đồ CSDL / cấu trúc module code thật bên dưới chưa. Nếu vẫn còn chuỗi giữ chỗ `[GHI...]` hoặc `[DÁN...]`, hãy DỪNG LẠI và hỏi tôi cung cấp đúng thiết kế/code thật từ kho Git trước, tuyệt đối không tự bịa tên bảng/hàm hay tài liệu tham khảo ngoài danh mục.

Tôi đang viết bản thảo Chương [GHI 1, 2 HOẶC 3] cho Quyển báo cáo ĐATN đề tài "Xây dựng hệ thống hỗ trợ tuyển dụng và quản lý đánh giá ứng viên" (Khoa CNTT - Trường ĐH Đại Nam).
Thiết kế và mã nguồn thực tế hiện tại trong kho Git của tôi như sau:
[DÁN LƯỢC ĐỒ CSDL / CẤU TRÚC MODULE THẬT CỦA BẠN VÀO ĐÂY]

Hãy hỗ trợ tôi:
1. Triển khai nội dung chi tiết từng tiểu mục của chương theo văn phong học thuật tiếng Việt sáng sủa, dễ hiểu, logic chặt chẽ (không dùng dấu gạch ngang dài em-dash, không viết lời sáo rỗng, không chép lý thuyết đại cương thừa thãi).
2. Đảm bảo mọi sơ đồ, tên bảng, tên thuật toán trong văn bản khớp 100% với code thật của tôi.
3. Chỉ trích dẫn chuẩn IEEE `[1]..[5]` từ đúng 05 tài liệu gốc trong Hồ sơ ngữ cảnh mã #364 (nhắc tôi mở văn bản gốc kiểm tra chéo thông tin thư mục); nếu cần thêm dẫn chứng ngoài 5 nguồn này, chỉ ghi `[CẦN TỰ TRA CỨU NGUỒN THẬT VỀ ...]` chứ tuyệt đối không tự sáng tác bài báo hay URL.
```

**PROMPT #07 (Trước 22/02/2027): Phân tích CSV số liệu đo thật, viết Phân tích sai số & Hoàn thiện Chương 4 - 5**
```text
[ĐIỀU KIỆN CHẶN BẮT BUỘC - KIỂM TRA TRƯỚC KHI VIẾT]:
Trước khi viết bất kỳ dòng nào của Chương 4 hoặc Chương 5, bạn PHẢI kiểm tra đủ 4 mục dữ liệu đầu vào bên dưới. Nếu bất kỳ mục nào vẫn còn chuỗi giữ chỗ (`[ĐIỀN...]`, `[DÁN...]`, `[MÔ TẢ...]`) hoặc thiếu nội dung CSV/log gốc, thiếu cấu hình phần cứng đo, thiếu cỡ mẫu N, hoặc thiếu mô tả ca lỗi thực tế: bạn PHẢI DỪNG LẠI NGAY, chỉ trả về danh sách các dữ liệu thực nghiệm tôi cần chạy đo bổ sung, TUYỆT ĐỐI KHÔNG viết Chương 4 và KHÔNG sinh bất kỳ bảng số liệu minh họa hay giả định nào.

Dữ liệu thực nghiệm thu trực tiếp từ máy đo của tôi cho đề tài "Xây dựng hệ thống hỗ trợ tuyển dụng và quản lý đánh giá ứng viên":
1. Cấu hình phần cứng & môi trường chạy thật: [ĐIỀN CẤU HÌNH MÁY / ĐIỆN THOẠI / BO MẠCH ĐO THẬT]
2. Cỡ mẫu kiểm thử (N) & cấu hình Baseline đối sánh: [ĐIỀN RÕ CỠ MẪU N VÀ BASELINE ĐÃ CHẠY]
3. Nội dung tệp CSV/log kết quả đo thực nghiệm gốc: [DÁN BẢNG SỐ LIỆU CSV ĐO THẬT VÀO ĐÂY]
4. Ghi nhận 3 - 5 trường hợp hệ thống xử lý lỗi hoặc chậm trong thực tế: [MÔ TẢ CA LỖI THẬT]

Khi và chỉ khi 4 mục trên đã có dữ liệu thật đầy đủ, hãy giúp tôi biên soạn Chương 4 và Chương 5 để kịp nộp Kiểm soát chất lượng cấp Khoa (22/02/2027):
1. Kẻ bảng tổng hợp và phân tích sâu ý nghĩa kỹ thuật của từng con số (giữ nguyên 100% số liệu tôi cung cấp, tuyệt đối không tự sửa hay bịa thêm số; nếu có chỉ số chưa đạt ngưỡng kỳ vọng, hãy phân tích thẳng thắn nguyên nhân kỹ thuật).
2. Viết tiểu mục 'Phân tích sai số và các trường hợp biên' thật trung thực, thuyết phục từ các ca lỗi thật.
3. Viết Chương 5 đối chiếu rõ mức độ hoàn thành từng mục tiêu đề cương, hạn chế hiện tại và hướng phát triển tiếp theo.
```

**PROMPT #08 (Chặng 03 - 08/03/2027): Thiết kế 12 Slide & Luyện vấn đáp Hội đồng bảo vệ 1-đối-1**
```text
Tôi chuẩn bị bảo vệ ĐATN trước Hội đồng Khoa CNTT (03 - 08/03/2027) cho đề tài "Xây dựng hệ thống hỗ trợ tuyển dụng và quản lý đánh giá ứng viên".
1. Hãy lập nội dung chi tiết cho đúng 12 Slide thuyết trình trong 10 phút (ghi rõ tiêu đề, hình/bảng cần chiếu và lời nói ngắn gọn cho từng slide, lồng ghép khéo léo màn demo 60 giây đắt giá nhất của đề tài).
2. Hãy đóng vai Hội đồng chấm ĐATN nghiêm khắc, lần lượt hỏi tôi từng câu một bắt đầu từ 05 câu hỏi trọng tâm sau (sau đó hỏi xoáy thêm 3 câu dựa trên câu trả lời của tôi):
  - Khi gặp một file CV PDF thiết kế chia 2 cột dọc (cột trái ghi Liên hệ & Kỹ năng, cột phải ghi Kinh nghiệm làm việc), thuật toán đọc PDF của em xử lý thế nào để không ghép nhầm dòng chữ hai cột?
  - Nếu ứng viên viết trong CV là 'JS, Postgres, K8s' còn bản JD của HR viết là 'JavaScript, PostgreSQL, Kubernetes' thì bộ chấm độ khớp JD-CV nhận diện sự tương đương bằng cách nào?
  - Cơ chế 'Blind Scorecard' được em bảo vệ ở tầng API Backend như thế nào để một người phỏng vấn mở F12 Network Tab cũng không xem trước được điểm của đồng nghiệp trước khi tự nộp phiếu?
  - Nếu người dùng tải lên một file PDF chỉ toàn ảnh scan (không có lớp text ẩn bên trong) hoặc file giả mạo đuôi `.pdf` thì hệ thống xử lý ngoại lệ ra sao?
  - Trên tập kiểm thử 50 CV đa bố cục ở Chương 4, độ chính xác trích xuất các trường thông tin liên hệ và kỹ năng của em đạt bao nhiêu %, nhóm CV nào hay bị lỗi nhất?
Với mỗi câu trả lời tôi gõ vào, hãy chấm điểm trên thang 10, chỉ ra điểm yếu dễ bị bắt bẻ và hướng dẫn tôi cách trả lời lại gọn trong 3 câu sắc bén.
```


## PHẦN 6. BỘ CÂU HỎI HỘI ĐỒNG HAY HỎI XOÁY RIÊNG ĐỀ TÀI NÀY & KỊCH BẢN BẢO VỆ


### 6.1. Năm câu hỏi phản biện 'sát sườn' bạn phải trả lời trôi chảy trước ngày 03/03/2027

Đừng đợi bước vào phòng bảo vệ mới nghĩ câu trả lời! Dưới đây là **05 câu hỏi chuyên môn xoáy thẳng vào bản chất đề tài của bạn** mà Giảng viên phản biện và Ủy viên Hội đồng rất hay đặt ra. Hãy tự viết câu trả lời dựa trên chính mã nguồn và bảng số liệu Chương 4 của bạn:

1. **Câu hỏi 1:** Khi gặp một file CV PDF thiết kế chia 2 cột dọc (cột trái ghi Liên hệ & Kỹ năng, cột phải ghi Kinh nghiệm làm việc), thuật toán đọc PDF của em xử lý thế nào để không ghép nhầm dòng chữ hai cột?
2. **Câu hỏi 2:** Nếu ứng viên viết trong CV là 'JS, Postgres, K8s' còn bản JD của HR viết là 'JavaScript, PostgreSQL, Kubernetes' thì bộ chấm độ khớp JD-CV nhận diện sự tương đương bằng cách nào?
3. **Câu hỏi 3:** Cơ chế 'Blind Scorecard' được em bảo vệ ở tầng API Backend như thế nào để một người phỏng vấn mở F12 Network Tab cũng không xem trước được điểm của đồng nghiệp trước khi tự nộp phiếu?
4. **Câu hỏi 4:** Nếu người dùng tải lên một file PDF chỉ toàn ảnh scan (không có lớp text ẩn bên trong) hoặc file giả mạo đuôi `.pdf` thì hệ thống xử lý ngoại lệ ra sao?
5. **Câu hỏi 5:** Trên tập kiểm thử 50 CV đa bố cục ở Chương 4, độ chính xác trích xuất các trường thông tin liên hệ và kỹ năng của em đạt bao nhiêu %, nhóm CV nào hay bị lỗi nhất?


### 6.2. Công thức chuẩn bị buổi Bảo vệ an toàn & Hoàn thiện 07 ngày sau bảo vệ

| Hạng mục chuẩn bị | Hướng dẫn thực hiện để tự tin 100% tại phòng Hội đồng |
| --- | --- |
| 1. Video Demo dự phòng 90 giây | Quay sẵn 1 video màn hình/thiết bị chạy mượt kịch bản ấn tượng nhất (không cắt ghép, độ phân giải 1080p), đặt ngay ngoài màn hình Desktop và chép vào USB phòng khi Wi-Fi hội trường hoặc cáp HDMI gặp sự cố. |
| 2. Tệp dữ liệu mẫu mở sẵn | Đăng nhập sẵn các tab vai trò (Sinh viên/Khách hàng, Quản trị viên...) và để sẵn thư mục ảnh/file CSV/mã QR mẫu ngay trên Desktop; tuyệt đối không tốn 1 phút đứng gõ đăng ký tài khoản mới trước Hội đồng. |
| 3. Nguyên tắc trả lời 3 câu | (Câu 1) Trả lời trực diện câu hỏi; (Câu 2) Dẫn chứng bằng thiết kế bảng/thuật toán ở Chương 3 và con số đo ở Chương 4; (Câu 3) Nếu vượt phạm vi đã làm, nhận thẳng thắn là giới hạn hiện tại và nêu hướng mở rộng hợp lý. |
| 4. Chỉnh sửa trong 07 ngày sau bảo vệ | Ghi chép đầy đủ mọi ý kiến góp ý của Thư ký và thành viên Hội đồng; chỉnh sửa quyển báo cáo + lập 'Bảng giải trình tiếp thu chỉnh sửa sau bảo vệ' gửi GVHD duyệt lưu chiểu đúng hạn 07 ngày theo quy định Khoa. |
