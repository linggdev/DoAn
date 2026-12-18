export const ERROR_CODE_MESSAGES: Record<string, { title: string; description: string }> = {
  // S3.8 - S3.22: Pipeline State Machine & Guards
  GUARD_NOT_NEXT_STAGE: {
    title: 'Không thể nhảy cóc hoặc lùi vòng tuyển dụng',
    description:
      'Theo quy trình chuẩn hóa, ứng viên chỉ được chuyển tiến tuần tự từng bước tới vòng kế tiếp trong cấu hình vị trí (hoặc chuyển sang Loại hồ sơ).',
  },
  GUARD_TERMINAL_STATE: {
    title: 'Hồ sơ đã ở trạng thái kết thúc',
    description:
      'Ứng viên đã Trúng tuyển hoặc Đã loại. Trạng thái kết thúc được khóa cố định để bảo toàn số lượng định biên tuyển dụng.',
  },
  GUARD_REJECT_REASON_REQUIRED: {
    title: 'Bắt buộc nhập lý do loại hồ sơ',
    description:
      'Mọi thao tác loại ứng viên phải ghi nhận lý do cụ thể vào lịch sử tuyển dụng.',
  },
  GUARD_INTERVIEW_REQUIRED: {
    title: 'Chốt chặn vòng Phỏng vấn: Chưa có lịch hẹn hợp lệ',
    description:
      'Bắt buộc phải tạo lịch phỏng vấn và phân công ít nhất 1 giám khảo trước khi chuyển ứng viên sang vòng Phỏng vấn.',
  },
  GUARD_SCORECARDS_INCOMPLETE: {
    title: 'Chốt chặn vòng Đề nghị: Hội đồng chưa nộp đủ phiếu chấm',
    description:
      '100% thành viên hội đồng phỏng vấn phải hoàn tất nộp phiếu đánh giá độc lập trước khi chuyển ứng viên sang vòng Đề nghị (Offer).',
  },
  GUARD_DISQUALIFIED: {
    title: 'Chốt chặn Điểm liệt chuyên môn',
    description:
      'Ứng viên có điểm trung bình ở tiêu chí Điểm liệt dưới ngưỡng 2.0. Hệ thống tự động khóa quyền chuyển sang vòng Đề nghị (Offer).',
  },
  GUARD_VARIANCE_UNRESOLVED: {
    title: 'Cảnh báo Lệch điểm Hội đồng (Δ ≥ 2.0) — Cần họp Hiệu chuẩn',
    description:
      'Giữa các giám khảo có độ lệch điểm từ 2.0 trở lên. Nhân sự hoặc Trưởng bộ phận cần ghi biên bản Hiệu chuẩn trước khi chuyển sang vòng Đề nghị (Offer).',
  },
  GUARD_SCORE_BELOW_THRESHOLD: {
    title: 'Điểm tổng kết Trọng số (S) chưa đạt ngưỡng đậu',
    description:
      'Điểm tổng kết có trọng số của ứng viên thấp hơn ngưỡng điểm chuẩn của vị trí tuyển dụng này.',
  },
  GUARD_OFFER_NOT_APPROVED: {
    title: 'Đề nghị nhận việc chưa được Trưởng bộ phận phê duyệt',
    description:
      'Trưởng bộ phận phụ trách phải xác nhận phê duyệt Offer trước khi Nhân sự chốt chuyển ứng viên sang trạng thái Trúng tuyển.',
  },
  GUARD_HEADCOUNT_FULL: {
    title: 'Đã tuyển đủ định biên cho vị trí này',
    description:
      'Vị trí tuyển dụng này đã đủ số lượng chỉ tiêu cho phép. Hệ thống tự động chặn tuyển vượt định biên.',
  },

  // Requisition, Job & Criteria Invariants
  JOB_CONFIG_LOCKED_APPLICANTS: {
    title: 'Cấu hình đã được khóa bảo vệ (Đã có ứng viên nộp hồ sơ)',
    description:
      'Để đảm bảo tính công bằng cho mọi ứng viên, khi vị trí tuyển dụng đã tiếp nhận hồ sơ, danh sách vòng, ngưỡng điểm và bộ tiêu chí chấm điểm sẽ được khóa chỉnh sửa.',
  },
  JOB_CONFIG_LOCKED: {
    title: 'Cấu hình đã được khóa bảo vệ (Đã có ứng viên nộp hồ sơ)',
    description:
      'Để đảm bảo tính công bằng cho mọi ứng viên, khi vị trí tuyển dụng đã tiếp nhận hồ sơ, danh sách vòng, ngưỡng điểm và bộ tiêu chí chấm điểm sẽ được khóa chỉnh sửa.',
  },
  REQ_ALREADY_HAS_JOB: {
    title: 'Yêu cầu định biên đã có vị trí tuyển dụng liên kết',
    description:
      'Mỗi yêu cầu định biên chỉ được phép liên kết tương ứng với 1 vị trí tuyển dụng duy nhất.',
  },
  REQ_NOT_APPROVED: {
    title: 'Yêu cầu định biên chưa được duyệt',
    description:
      'Chỉ các yêu cầu định biên ở trạng thái Đã duyệt mới được phép khởi tạo vị trí tuyển dụng.',
  },
  REQ_INVALID_HEADCOUNT: {
    title: 'Chỉ tiêu định biên không hợp lệ',
    description:
      'Số lượng cần tuyển bắt buộc phải là số nguyên dương lớn hơn 0.',
  },
  JOB_HEADCOUNT_BELOW_FILLED: {
    title: 'Chỉ tiêu định biên nhỏ hơn số lượng đã tuyển',
    description:
      'Không thể điều chỉnh chỉ tiêu tuyển dụng xuống thấp hơn số lượng ứng viên đã chính thức trúng tuyển.',
  },
  JOB_NOT_PUBLISHABLE: {
    title: 'Chưa đủ điều kiện đăng tuyển vị trí',
    description:
      'Vị trí tuyển dụng phải liên kết với yêu cầu định biên đã duyệt và có bộ tiêu chí chấm điểm hợp lệ với tổng trọng số đúng 100%.',
  },
  JOB_CRITERIA_WEIGHT_INVALID: {
    title: 'Trọng số tiêu chí chưa bằng 100%',
    description:
      'Không thể đăng tuyển vị trí khi tổng trọng số các tiêu chí chưa đạt đúng 100%.',
  },
  CRITERIA_WEIGHT_SUM: {
    title: 'Tổng trọng số Barem phải đúng bằng 100%',
    description:
      'Tổng trọng số của tất cả các tiêu chí chấm điểm trong một vị trí bắt buộc phải bằng chính xác 100%.',
  },
  CRITERIA_WEIGHT_SUM_INVALID: {
    title: 'Tổng trọng số Barem không hợp lệ',
    description:
      'Tổng trọng số của các tiêu chí đánh giá phải bằng đúng 100%.',
  },
  CRITERIA_INVALID: {
    title: 'Dữ liệu tiêu chí chấm điểm không hợp lệ',
    description:
      'Tên tiêu chí không được để trống, không được trùng lặp trong cùng một vị trí, và trọng số mỗi tiêu chí phải là số nguyên từ 1% đến 100%.',
  },
  STAGE_REQUIRED: {
    title: 'Không thể tắt vòng tuyển dụng bắt buộc',
    description:
      'Các vòng cốt lõi (Ứng tuyển, Phỏng vấn, Đề nghị, Trúng tuyển, Loại) là bắt buộc trong quy trình. Chỉ vòng Sàng lọc và Kiểm tra mới được phép bật hoặc tắt.',
  },
  STAGE_INVALID: {
    title: 'Cấu hình vòng tuyển dụng không hợp lệ',
    description:
      'Mã vòng tuyển dụng không nằm trong danh mục hệ thống hoặc tên vòng bị để trống.',
  },

  // IAM & Org Structure Invariants
  USER_IS_DEPT_MANAGER: {
    title: 'Nhân sự đang giữ chức vụ Trưởng bộ phận',
    description:
      'Không thể xóa hoặc khóa nhân sự này vì đang đảm nhiệm vai trò Trưởng bộ phận. Vui lòng điều chuyển chức vụ trước khi thao tác.',
  },
  DEPARTMENT_HAS_JOBS: {
    title: 'Phòng ban đang có vị trí tuyển dụng hoạt động',
    description:
      'Không thể xóa phòng ban khi vẫn đang có các vị trí tuyển dụng liên kết.',
  },
  DEPARTMENT_HAS_MEMBERS: {
    title: 'Phòng ban đang có nhân sự trực thuộc',
    description:
      'Không thể xóa phòng ban khi vẫn còn nhân sự trực thuộc. Hãy điều chuyển nhân sự sang phòng ban khác trước.',
  },

  // Candidate Apply & Duplicate Guards
  APPLY_JOB_NOT_OPEN: {
    title: 'Vị trí tuyển dụng hiện không nhận hồ sơ',
    description:
      'Vị trí tuyển dụng đang ở trạng thái Bản nháp hoặc Đã đóng nên không thể tiếp nhận hồ sơ ứng tuyển mới.',
  },
  APPLY_DUPLICATE_JOB: {
    title: 'Hồ sơ đã ứng tuyển trước đó',
    description:
      'Ứng viên đã nộp hồ sơ cho vị trí này với cùng Email hoặc Số điện thoại. Mỗi ứng viên chỉ được nộp 1 đơn cho cùng một vị trí.',
  },
  APPLY_INVALID_FILE: {
    title: 'Định dạng hoặc dung lượng tệp CV không hợp lệ',
    description:
      'Hệ thống chỉ chấp nhận tệp hồ sơ định dạng .PDF hoặc .DOCX với dung lượng tối đa không quá 5 MB.',
  },
  APPLY_FILE_REQUIRED: {
    title: 'Chưa đính kèm tệp CV hợp lệ',
    description:
      'Vui lòng tải lên tệp CV định dạng .PDF hoặc .DOCX (≤ 5 MB) để hoàn tất nộp hồ sơ.',
  },
  CV_SERVICE_UNAVAILABLE: {
    title: 'Dịch vụ phân tích CV đang tạm gián đoạn',
    description:
      'Hồ sơ đã được tiếp nhận an toàn. Nhân sự có thể bấm Phân tích lại CV sau ít phút.',
  },

  // Evaluation, Scorecard Engine & Interview Guards
  EVAL_NOT_PARTICIPANT: {
    title: 'Không thuộc Hội đồng Phỏng vấn được phân công',
    description:
      'Chỉ giám khảo được phân công trong hội đồng phỏng vấn của ứng viên mới có quyền chấm điểm và nộp phiếu đánh giá độc lập.',
  },
  EVAL_ALREADY_SUBMITTED: {
    title: 'Phiếu đánh giá đã được nộp cố định',
    description:
      'Sau khi giám khảo xác nhận nộp phiếu chấm điểm, mọi điểm số và nhận xét được lưu cố định để đảm bảo khách quan và không thể chỉnh sửa lại.',
  },
  EVAL_INCOMPLETE_SCORES: {
    title: 'Phiếu chấm thiếu điểm cho một số tiêu chí Barem',
    description:
      'Giám khảo bắt buộc phải chấm đầy đủ toàn bộ các tiêu chí trong bộ Barem của vị trí trước khi nộp phiếu.',
  },
  EVAL_INVALID_SCORE: {
    title: 'Điểm đánh giá không đúng chuẩn thang điểm 1.0–5.0 (bước 0.5)',
    description:
      'Điểm mỗi tiêu chí bắt buộc nằm trong khoảng [1.0, 5.0] và theo bước nhảy 0.5 (ví dụ: 1.0, 1.5, 2.0, ..., 5.0).',
  },
  INTERVIEW_INVALID: {
    title: 'Cấu hình Hội đồng hoặc Thời gian Phỏng vấn không hợp lệ',
    description:
      'Mỗi buổi phỏng vấn cần chọn từ 1 đến 5 giám khảo trong danh sách nhân sự chuyên môn và thiết lập lịch hợp lệ.',
  },
  INTERVIEW_HAS_SCORECARDS: {
    title: 'Không thể hủy hoặc thay đổi hội đồng khi đã có phiếu đã nộp',
    description:
      'Buổi phỏng vấn đã phát sinh phiếu đánh giá chính thức nên hệ thống khóa thao tác hủy hoặc đổi hội đồng để bảo toàn dữ liệu.',
  },
  CALIB_NOTE_TOO_SHORT: {
    title: 'Biên bản họp Hiệu chuẩn quá ngắn',
    description:
      'Biên bản thống nhất giải quyết chênh lệch điểm hội đồng (Δ ≥ 2.0) bắt buộc phải có tối thiểu 10 ký tự mô tả rõ ràng.',
  },
  CALIB_NOT_REQUIRED: {
    title: 'Hồ sơ chưa phát sinh cảnh báo Hiệu chuẩn',
    description:
      'Chỉ ghi biên bản họp Hiệu chuẩn khi hội đồng đã chấm đủ phiếu và phát sinh độ lệch điểm (Δ ≥ 2.0) hoặc cảnh báo điểm liệt cá nhân.',
  },
  AUTH_INVALID_CREDENTIALS: {
    title: 'Email, mật khẩu không đúng hoặc tài khoản đã bị khóa',
    description:
      'Vui lòng kiểm tra lại thông tin đăng nhập hoặc liên hệ Quản trị viên nếu tài khoản đang bị tạm khóa.',
  },
  AUTH_UNAUTHORIZED: {
    title: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ',
    description: 'Vui lòng đăng nhập lại để tiếp tục thao tác với hệ thống.',
  },
  RBAC_FORBIDDEN: {
    title: 'Không có quyền thực hiện thao tác này',
    description: 'Vai trò tài khoản hiện tại không được phép truy cập chức năng hoặc dữ liệu này.',
  },
  AUTH_FORBIDDEN: {
    title: 'Không có quyền thực hiện thao tác này',
    description: 'Vai trò tài khoản hiện tại không được phép truy cập chức năng hoặc dữ liệu này.',
  },
  RBAC_SCOPE_DENIED: {
    title: 'Vượt quá phạm vi phòng ban hoặc hội đồng được giao',
    description: 'Bạn chỉ được xem và thao tác trên chiến dịch thuộc phòng ban hoặc buổi phỏng vấn được phân công.',
  },
  USER_EMAIL_TAKEN: {
    title: 'Email này đã được đăng ký trong hệ thống',
    description: 'Mỗi tài khoản sử dụng một email duy nhất (không phân biệt chữ hoa/thường).',
  },
  USER_INVALID: {
    title: 'Thông tin tài khoản không hợp lệ',
    description: 'Vui lòng kiểm tra lại họ tên, email, mật khẩu tối thiểu 6 ký tự và vai trò hợp lệ.',
  },
  DEPT_INVALID: {
    title: 'Thông tin phòng ban không hợp lệ',
    description: 'Tên phòng ban không được để trống và không trùng lặp.',
  },
  APPLY_INVALID_INPUT: {
    title: 'Dữ liệu hồ sơ hoặc thẩm định không hợp lệ',
    description: 'Vui lòng điền đầy đủ thông tin bắt buộc trước khi gửi.',
  },
  TRACK_NOT_FOUND: {
    title: 'Không tìm thấy hồ sơ với mã tra cứu này',
    description: 'Vui lòng kiểm tra lại mã tra cứu hồ sơ được cấp trong email xác nhận sau khi nộp đơn.',
  },
  APP_NOT_FOUND: {
    title: 'Không tìm thấy đơn ứng tuyển',
    description: 'Đơn ứng tuyển không tồn tại hoặc đã bị xóa.',
  },
  JOB_NOT_FOUND: {
    title: 'Không tìm thấy vị trí tuyển dụng',
    description: 'Chiến dịch tuyển dụng này không tồn tại hoặc chưa được công khai.',
  },
};

export function resolveGuardMessage(code?: string, fallbackMessage?: string) {
  if (code && ERROR_CODE_MESSAGES[code]) {
    return ERROR_CODE_MESSAGES[code];
  }
  return {
    title: 'Thao tác bị từ chối bởi Quy tắc Nghiệp vụ',
    description: fallbackMessage || 'Vui lòng kiểm tra lại điều kiện tiên quyết của vòng tuyển dụng.',
  };
}

