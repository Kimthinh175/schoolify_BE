import { BloomLevel, QuestionFormat } from '@prisma/client';
import { ExamBankSeedItem } from './grade-seed.types';

export const GRADE11_TIN_SEED_ITEMS: ExamBankSeedItem[] = [
  // =========================================================================
  // CHƯƠNG 1 (HK1): HỆ ĐIỀU HÀNH, PHẦN MỀM NGUỒN MỞ & KIẾN TRÚC MÁY TÍNH (12 câu)
  // =========================================================================
  {
    id: 'g11-tin-01',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'He dieu hanh',
    trapTag: 'Nham lan chuc nang HDH voi phan mem ung dung',
    title: 'Vai trò cốt lõi của Hệ điều hành',
    question:
      'Chức năng cốt lõi nào sau đây thuộc về hệ điều hành (Operating System) trong máy tính?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Soạn thảo văn bản hành chính và thiết kế bản trình chiếu.' },
      {
        key: 'B',
        content: 'Quản lí tài nguyên phần cứng (CPU, bộ nhớ, thiết bị ngoại vi), quản lí tệp và cung cấp giao diện làm việc.',
      },
      { key: 'C', content: 'Trực tiếp chuyển đổi dòng điện xoay chiều thành điện một chiều cho bo mạch chủ.' },
      { key: 'D', content: 'Biên dịch mọi trang web HTML thành hình ảnh tĩnh trước khi hiển thị.' },
    ],
    correctChoice: 'B',
    explanation:
      'Hệ điều hành đóng vai trò trung gian giữa người dùng/ứng dụng với phần cứng, chịu trách nhiệm quản lí tiến trình, bộ nhớ, hệ thống tệp, thiết bị ngoại vi và cung cấp giao diện người dùng.',
  },
  {
    id: 'g11-tin-02',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Phan mem nguon mo',
    trapTag: 'Nham lan giay phep GNU GPL voi phan mem doc quyen',
    title: 'Đặc trưng của giấy phép GNU GPL',
    question:
      'Một phần mềm được phát hành theo giấy phép nguồn mở **GNU GPL** cho phép người dùng thực hiện quyền nào sau đây?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Chỉ được sử dụng miễn phí trong 30 ngày, không được xem mã nguồn.' },
      { key: 'B', content: 'Được phép sửa đổi mã nguồn rồi đóng mã nguồn để bán độc quyền dưới giấy phép kín.' },
      {
        key: 'C',
        content: 'Được tự do sử dụng, nghiên cứu mã nguồn, sửa đổi và phân phối lại phiên bản phái sinh với điều kiện giữ nguyên giấy phép GPL.',
      },
      { key: 'D', content: 'Bắt buộc phải trả phí bản quyền hằng năm cho tác giả ban đầu mới được chạy chương trình.' },
    ],
    correctChoice: 'C',
    explanation:
      'Giấy phép GNU GPL (Copyleft) bảo đảm bốn quyền tự do cơ bản với mã nguồn và yêu cầu các bản phái sinh khi phân phối lại cũng phải duy trì các quyền tự do tương tự theo GPL.',
  },
  {
    id: 'g11-tin-03',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Kien truc CPU',
    trapTag: 'Nham lan chuc nang giua ALU, CU va Register',
    title: 'Chức năng của khối ALU trong CPU',
    question:
      'Trong kiến trúc của bộ xử lí trung tâm (CPU), bộ phận nào trực tiếp thực hiện các phép toán số học (cộng, trừ, nhân, chia) và các phép toán logic (AND, OR, NOT)?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Bộ số học và logic (ALU – Arithmetic Logic Unit).' },
      { key: 'B', content: 'Bộ điều khiển (CU – Control Unit).' },
      { key: 'C', content: 'Bộ nhớ chỉ đọc (ROM).' },
      { key: 'D', content: 'Cổng kết nối ngoại vi (USB Controller).' },
    ],
    correctChoice: 'A',
    explanation:
      'CPU gồm 3 thành phần chính: ALU thực hiện phép toán số học và logic; CU điều phối quá trình đọc, giải mã và thực thi lệnh; các thanh ghi (Register) lưu trữ tạm thời dữ liệu và lệnh đang xử lí.',
  },
  {
    id: 'g11-tin-04',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Phan cap bo nho',
    trapTag: 'Dao nguoc thu tu toc do RAM, Cache va SSD',
    title: 'So sánh tốc độ và tính chất RAM, ROM, Cache',
    question:
      'Sắp xếp nào sau đây thể hiện đúng thứ tự **tốc độ truy cập giảm dần** của các loại bộ nhớ trong máy tính?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'RAM > Cache > Thanh ghi (Register) > Ổ cứng SSD.' },
      { key: 'B', content: 'Ổ cứng SSD > RAM > Cache > Thanh ghi (Register).' },
      { key: 'C', content: 'Cache > Thanh ghi (Register) > Ổ cứng SSD > RAM.' },
      { key: 'D', content: 'Thanh ghi (Register) > Cache > RAM > Ổ cứng SSD.' },
    ],
    correctChoice: 'D',
    explanation:
      'Trong phân cấp bộ nhớ, tốc độ truy cập giảm dần khi càng xa lõi CPU: Thanh ghi (nhanh nhất) > Bộ nhớ đệm Cache (L1/L2/L3) > Bộ nhớ chính RAM > Bộ nhớ ngoài (SSD/HDD).',
  },
  {
    id: 'g11-tin-05',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Cong logic co ban',
    trapTag: 'Tinh sai thu tu phep NOT, OR, XOR',
    title: 'Tính giá trị biểu thức cổng logic',
    question:
      'Cho các đầu vào nhị phân $A = 0,\\; B = 0,\\; C = 1$. Giá trị đầu ra của biểu thức logic $Y = ((A \\text{ AND } B) \\text{ OR } (\\text{NOT } B)) \\text{ XOR } C$ bằng bao nhiêu?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$0$' },
      { key: 'B', content: '$1$' },
      { key: 'C', content: '$2$' },
      { key: 'D', content: 'Không xác định vì có phép XOR.' },
    ],
    correctChoice: 'A',
    explanation:
      'Tính từng bước: $A \\text{ AND } B = 0 \\text{ AND } 0 = 0$; $\\text{NOT } B = \\text{NOT } 0 = 1$; suy ra $(0 \\text{ OR } 1) = 1$. Cuối cùng $Y = 1 \\text{ XOR } C = 1 \\text{ XOR } 1 = 0$.',
  },
  {
    id: 'g11-tin-06',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'HDH PC Mobile va OSS',
    trapTag: 'Danh dong Freeware voi Open Source',
    title: 'Nhận định về Hệ điều hành PC/Mobile và Phần mềm nguồn mở',
    question:
      'Xét các phát biểu sau về hệ điều hành và phần mềm nguồn mở:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Hệ điều hành thiết bị di động (như Android, iOS) được thiết kế tối ưu cho thao tác cảm ứng, quản lí năng lượng pin và các cảm biến/kết nối không dây.',
        isCorrect: true,
        explain: 'Đúng. Đặc thù của thiết bị di động là màn hình cảm ứng, nguồn pin giới hạn và nhiều cảm biến tích hợp.',
      },
      {
        subId: 'b',
        statement:
          'Mọi phần mềm cho phép tải và sử dụng miễn phí (Freeware) đều là phần mềm nguồn mở (Open Source Software).',
        isCorrect: false,
        explain: 'Sai. Freeware chỉ miễn phí khi dùng nhưng thường đóng mã nguồn, không cho phép người dùng xem hay sửa đổi mã nguồn.',
      },
      {
        subId: 'c',
        statement:
          'Cơ chế Plug & Play (cắm là chạy) giúp hệ điều hành tự động nhận diện phần cứng mới kết nối và hỗ trợ nạp trình điều khiển (driver) phù hợp.',
        isCorrect: true,
        explain: 'Đúng. Plug & Play giảm thao tác cấu hình thủ công khi gắn thiết bị ngoại vi như chuột, bàn phím, máy in.',
      },
      {
        subId: 'd',
        statement:
          'Các hệ điều hành thương mại phổ biến như Windows và macOS đều bắt buộc phát hành toàn bộ mã nguồn hạt nhân theo giấy phép GNU GPL.',
        isCorrect: false,
        explain: 'Sai. Windows và macOS là hệ điều hành thương mại nguồn đóng (độc quyền), không phát hành mã nguồn theo GNU GPL.',
      },
    ],
    explanation:
      'a) Đúng, b) Sai (Freeware khác Open Source), c) Đúng, d) Sai (Windows/macOS là phần mềm thương mại nguồn đóng).',
  },
  {
    id: 'g11-tin-07',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Mach cong toan phan Full-Adder',
    trapTag: 'Quen tinh bit nho vao C_in khi tinh S va C_out',
    title: 'Đầu ra của mạch cộng toàn phần (Full-Adder)',
    question:
      'Một mạch cộng toàn phần (Full-Adder) nhận hai bit đầu vào $A = 1,\\; B = 1$ và bit nhớ vào $C_{\\text{in}} = 1$. Giá trị của bit tổng $S$ và bit nhớ ra $C_{\\text{out}}$ lần lượt là bao nhiêu?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$S = 0,\\; C_{\\text{out}} = 0$' },
      { key: 'B', content: '$S = 0,\\; C_{\\text{out}} = 1$' },
      { key: 'C', content: '$S = 1,\\; C_{\\text{out}} = 0$' },
      { key: 'D', content: '$S = 1,\\; C_{\\text{out}} = 1$' },
    ],
    correctChoice: 'D',
    explanation:
      'Với Full-Adder: $S = A \\oplus B \\oplus C_{\\text{in}} = 1 \\oplus 1 \\oplus 1 = 1$ và $C_{\\text{out}} = (A \\cdot B) + C_{\\text{in}} \\cdot (A \\oplus B) = 1 + 1 \\cdot 0 = 1$. Kiểm chứng theo hệ nhị phân: $1 + 1 + 1 = 11_2$, nên $C_{\\text{out}} = 1$ và $S = 1$.',
  },
  {
    id: 'g11-tin-08',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Phan tich mach logic to hop',
    trapTag: 'Nham lan phep XOR va phep OR trong bieu thuc logic',
    title: 'Kiểm tra bảng chân trị của mạch logic 3 đầu vào',
    question:
      'Cho mạch logic tổ hợp có 3 đầu vào nhị phân $A, B, C$ và đầu ra xác định bởi công thức $F = (A \\oplus B) \\cdot C + \\overline{A} \\cdot B$ (trong đó $\\oplus$ là XOR, $\\cdot$ là AND, $+$ là OR, $\\overline{A}$ là NOT $A$). Xét các phát biểu sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Khi $(A, B, C) = (0, 1, 0)$ thì đầu ra $F = 1$.',
        isCorrect: true,
        explain: 'Đúng. $F = (0 \\oplus 1) \\cdot 0 + \\overline{0} \\cdot 1 = 1 \\cdot 0 + 1 \\cdot 1 = 0 + 1 = 1$.',
      },
      {
        subId: 'b',
        statement: 'Khi $(A, B, C) = (1, 1, 1)$ thì đầu ra $F = 1$.',
        isCorrect: false,
        explain: 'Sai. $F = (1 \\oplus 1) \\cdot 1 + \\overline{1} \\cdot 1 = 0 \\cdot 1 + 0 \\cdot 1 = 0$.',
      },
      {
        subId: 'c',
        statement: 'Khi $(A, B, C) = (1, 0, 1)$ thì đầu ra $F = 1$.',
        isCorrect: true,
        explain: 'Đúng. $F = (1 \\oplus 0) \\cdot 1 + \\overline{1} \\cdot 0 = 1 \\cdot 1 + 0 = 1$.',
      },
      {
        subId: 'd',
        statement: 'Nếu cố định $B = 0$ và $C = 0$ thì $F = 0$ với mọi giá trị của $A$.',
        isCorrect: true,
        explain: 'Đúng. Khi $B = 0, C = 0$ ta có $F = (A \\oplus 0) \\cdot 0 + \\overline{A} \\cdot 0 = 0 + 0 = 0$.',
      },
    ],
    explanation:
      'Thay từng bộ giá trị $(A, B, C)$ vào $F = (A \\oplus B) \\cdot C + \\overline{A} \\cdot B$: a) Đúng ($F=1$), b) Sai ($F=0$), c) Đúng ($F=1$), d) Đúng.',
  },
  {
    id: 'g11-tin-09',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Danh dia chi bo nho RAM',
    trapTag: 'Chia nham cho 1000 thay vi 1024 (2^10) trong bo nho RAM',
    title: 'Tính dung lượng bộ nhớ theo độ rộng bus địa chỉ',
    question:
      'Một máy tính đơn giản có bus địa chỉ rộng $12$ bit và mỗi ô nhớ lưu trữ đúng $1\\text{ Byte}$. Biết $1\\text{ KB} = 2^{10}\\text{ Byte}$, dung lượng bộ nhớ tối đa mà CPU đánh địa chỉ trực tiếp được là bao nhiêu KB? (Chỉ ghi số nguyên)',
    defaultPoints: 0.5,
    shortAnswerCorrect: '4',
    explanation:
      'Với bus địa chỉ $12$ bit, CPU đánh địa chỉ được tối đa $2^{12} = 4096$ ô nhớ, tương ứng $4096\\text{ Byte} = \\frac{2^{12}}{2^{10}}\\text{ KB} = 2^2 = 4\\text{ KB}$.',
  },
  {
    id: 'g11-tin-10',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Bo cong nhi phan 4-bit',
    trapTag: 'Quen lan truyen bit nho qua 4 tang Full-Adder',
    title: 'Phép cộng nhị phân 4-bit trên mạch cộng nối tiếp',
    question:
      'Thực hiện phép cộng hai số nhị phân 4-bit không dấu $X = 1011_2$ và $Y = 1101_2$ bằng bộ cộng nối tiếp gồm 4 mạch Full-Adder (với bit nhớ ban đầu $C_0 = 0$). Giá trị bit nhớ ra cuối cùng $C_4$ và 4 bit tổng $S_3S_2S_1S_0$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$C_4 = 0$ và $S_3S_2S_1S_0 = 1000_2$' },
      { key: 'B', content: '$C_4 = 1$ và $S_3S_2S_1S_0 = 1000_2$' },
      { key: 'C', content: '$C_4 = 1$ và $S_3S_2S_1S_0 = 0100_2$' },
      { key: 'D', content: '$C_4 = 1$ và $S_3S_2S_1S_0 = 1010_2$' },
    ],
    correctChoice: 'B',
    explanation:
      'Cộng từ bit thấp đến bit cao: bit 0 ($1+1+0=10_2 \\Rightarrow S_0=0, C_1=1$); bit 1 ($1+0+1=10_2 \\Rightarrow S_1=0, C_2=1$); bit 2 ($0+1+1=10_2 \\Rightarrow S_2=0, C_3=1$); bit 3 ($1+1+1=11_2 \\Rightarrow S_3=1, C_4=1$). Kiểm chứng hệ thập phân: $11 + 13 = 24 = 11000_2$.',
  },
  {
    id: 'g11-tin-11',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Dem nghiem bang chan tri',
    trapTag: 'Bo sot truong hop (1,1,0) khi A XOR B = 0 nhung B.NOT(C) = 1',
    title: 'Đếm số tổ hợp đầu vào làm ngõ ra mạch logic bằng 1',
    question:
      'Cho mạch logic tổ hợp $F = (A \\oplus B) + (B \\cdot \\overline{C})$ với $A, B, C \\in \\{0, 1\\}$. Trong tổng số $8$ bộ giá trị đầu vào $(A, B, C)$, có bao nhiêu bộ làm cho $F = 1$?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '5',
    explanation:
      'Lập bảng chân trị cho 8 bộ $(A,B,C)$: $A \\oplus B = 1$ với 4 bộ $(0,1,0), (0,1,1), (1,0,0), (1,0,1)$. Trong 4 bộ còn lại mà $A = B$, biểu thức $B \\cdot \\overline{C} = 1$ chỉ đúng thêm ở bộ $(1,1,0)$. Vậy có tổng cộng $4 + 1 = 5$ bộ làm cho $F = 1$.',
  },
  {
    id: 'g11-tin-12',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Hieu nang CPU va xung nhip',
    trapTag: 'Doi sai don vi giay sang mili-giay hoac quen nhan CPI',
    title: 'Tính thời gian thực thi chương trình theo tần số xung nhịp CPU',
    question:
      'Một CPU hoạt động ở tần số xung nhịp $2\\text{ GHz}$ ($2 \\times 10^9$ chu kì/giây) thực thi một chương trình gồm $3 \\times 10^8$ lệnh, trung bình mỗi lệnh tiêu tốn $4$ chu kì xung nhịp. Thời gian CPU thực thi chương trình đó bằng bao nhiêu mili-giây (ms)?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '600',
    explanation:
      'Tổng số chu kì xung nhịp cần thiết là $3 \\times 10^8 \\times 4 = 1{,}2 \\times 10^9$ chu kì. Thời gian thực thi là $\\frac{1{,}2 \\times 10^9}{2 \\times 10^9} = 0{,}6\\text{ giây} = 600\\text{ ms}$.',
  },

  // =========================================================================
  // CHƯƠNG 2 (HK1): LƯU TRỮ TRỰC TUYẾN, TÌM KIẾM NÂNG CAO & AN TOÀN SỐ (9 câu)
  // =========================================================================
  {
    id: 'g11-tin-13',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 2,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Phan quyen Cloud Drive',
    trapTag: 'Nham lan quyen Nhan xet voi quyen Chinh sua',
    title: 'Quyền chia sẻ tài liệu trực tuyến',
    question:
      'Khi chia sẻ một tài liệu trên dịch vụ lưu trữ đám mây (như Google Drive), cần cấp quyền nào nếu muốn người nhận có thể đọc và ghi chú góp ý nhưng **không được trực tiếp sửa xóa nội dung gốc**?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Người xem (Viewer).' },
      { key: 'B', content: 'Người nhận xét (Commenter).' },
      { key: 'C', content: 'Người chỉnh sửa (Editor).' },
      { key: 'D', content: 'Chủ sở hữu (Owner).' },
    ],
    correctChoice: 'B',
    explanation:
      'Quyền Người nhận xét (Commenter) cho phép xem tài liệu và thêm bình luận/đề xuất góp ý mà không làm thay đổi trực tiếp nội dung gốc nếu chưa được chủ sở hữu duyệt.',
  },
  {
    id: 'g11-tin-14',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 2,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Toan tu tim kiem',
    trapTag: 'Nham lan giua filetype va site',
    title: 'Tác dụng của toán tử tìm kiếm filetype',
    question:
      'Khi sử dụng máy tìm kiếm (như Google), toán tử `filetype:pdf` được thêm vào từ khóa nhằm mục đích gì?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Tìm kiếm mọi trang web có tiêu đề chứa chữ pdf.' },
      { key: 'B', content: 'Chuyển đổi trực tiếp trang web hiện tại sang tệp PDF.' },
      { key: 'C', content: 'Giới hạn kết quả trả về chỉ gồm các tệp tin có định dạng PDF.' },
      { key: 'D', content: 'Loại trừ tất cả các tệp tin định dạng PDF khỏi kết quả tìm kiếm.' },
    ],
    correctChoice: 'C',
    explanation:
      'Toán tử `filetype:<định_dạng>` lọc các kết quả tìm kiếm sao cho chỉ trả về các tệp tin đúng định dạng chỉ định (như `pdf`, `docx`, `pptx`).',
  },
  {
    id: 'g11-tin-15',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 2,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Ket hop toan tu tim kiem',
    trapTag: 'Thieu dau ngoac kep hoac dat khoang trang sau dau hai cham',
    title: 'Kết hợp toán tử tìm kiếm nâng cao',
    question:
      'Để tìm chính xác cụm từ **đề thi học sinh giỏi** dưới dạng tệp **PDF** chỉ nằm trên cổng thông tin có tên miền `moet.gov.vn`, cú pháp truy vấn nào sau đây là chuẩn xác nhất?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`"đề thi học sinh giỏi" site:moet.gov.vn filetype:pdf`' },
      { key: 'B', content: '`đề thi học sinh giỏi site: moet.gov.vn filetype: pdf`' },
      { key: 'C', content: '`("đề thi học sinh giỏi") domain:moet.gov.vn type:pdf`' },
      { key: 'D', content: '`-"đề thi học sinh giỏi" site:moet.gov.vn filetype:pdf`' },
    ],
    correctChoice: 'A',
    explanation:
      'Cụm từ cần khớp chính xác đặt trong cặp ngoặc kép `"..."`, còn các toán tử `site:` và `filetype:` viết liền giá trị (không có dấu cách sau dấu `:`). Dấu `-` ở đáp án D sẽ loại trừ cụm từ.',
  },
  {
    id: 'g11-tin-16',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 2,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'An toan thong tin so',
    trapTag: 'Chu quan khi dung lai mat khau manh cho nhieu tai khoan',
    title: 'Phòng chống lừa đảo Phishing, 2FA và bảo vệ mật khẩu',
    question:
      'Xét các nhận định sau về an toàn thông tin khi giao tiếp trên không gian mạng:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Tấn công giả mạo (Phishing) thường tạo email, tin nhắn hoặc trang đăng nhập có giao diện giống tổ chức uy tín nhằm đánh cắp mật khẩu hoặc mã OTP.',
        isCorrect: true,
        explain: 'Đúng. Phishing đánh vào tâm lí vội vàng hoặc chủ quan của người dùng để chiếm đoạt thông tin nhạy cảm.',
      },
      {
        subId: 'b',
        statement:
          'Xác thực hai yếu tố (2FA) chỉ có tác dụng khi mật khẩu chính của người dùng ngắn hơn 8 kí tự.',
        isCorrect: false,
        explain: 'Sai. 2FA bổ sung lớp xác thực thứ hai độc lập với mật khẩu, giúp bảo vệ tài khoản ngay cả khi mật khẩu mạnh bị rò rỉ.',
      },
      {
        subId: 'c',
        statement:
          'Đặt chung một mật khẩu rất mạnh cho tất cả tài khoản email, ngân hàng và mạng xã hội là giải pháp bảo mật an toàn tối ưu.',
        isCorrect: false,
        explain: 'Sai. Nếu một dịch vụ bị lộ dữ liệu, kẻ xấu có thể dùng lại mật khẩu đó để chiếm đoạt hàng loạt tài khoản còn lại.',
      },
      {
        subId: 'd',
        statement:
          'Kiểm tra kĩ tên miền gốc của địa chỉ URL trước khi nhập tài khoản và mật khẩu giúp giảm đáng kể nguy cơ mắc bẫy trang web giả mạo.',
        isCorrect: true,
        explain: 'Đúng. Kẻ gian thường dùng tên miền na ná hoặc chèn tên thương hiệu vào phần tên miền phụ để đánh lừa người xem.',
      },
    ],
    explanation:
      'a) Đúng, b) Sai (2FA luôn cần thiết), c) Sai (không dùng trùng mật khẩu cho nhiều dịch vụ), d) Đúng.',
  },
  {
    id: 'g11-tin-17',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 2,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Quan li chia se Cloud Drive',
    trapTag: 'Hieu nham quyen tren thu muc cha voi thu muc con va link cong khai',
    title: 'Xử lí tình huống phân quyền thư mục dự án trên đám mây',
    question:
      'Nhóm trưởng tạo thư mục `DuAn_Tin11` trên Google Drive, chia sẻ quyền **Người chỉnh sửa (Editor)** cho 4 thành viên nhóm, quyền **Người nhận xét (Commenter)** cho giáo viên hướng dẫn, đồng thời bật chế độ "Bất kì ai có đường liên kết đều có thể Xem". Khẳng định nào sau đây là **đúng**?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Giáo viên hướng dẫn có thể xóa vĩnh viễn các tệp tin báo cáo của nhóm trong thư mục.' },
      { key: 'B', content: 'Người ngoài có đường liên kết có thể tự ý tải tệp mới lên thư mục `DuAn_Tin11`.' },
      {
        key: 'C',
        content: 'Thành viên nhóm có thể tải lên, sửa đổi nội dung tệp trong thư mục; giáo viên chỉ xem và góp ý nhận xét; người ngoài có liên kết chỉ được xem.',
      },
      { key: 'D', content: 'Chỉ có nhóm trưởng mới xem được tệp vì đường liên kết công khai xung đột với quyền thành viên.' },
    ],
    correctChoice: 'C',
    explanation:
      'Quyền được áp dụng theo vai trò cao nhất của từng người: Editor (thành viên) được thêm/sửa/xóa tệp trong thư mục; Commenter (giáo viên) chỉ xem và nhận xét; người có link công khai chỉ có quyền Viewer (xem).',
  },
  {
    id: 'g11-tin-18',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 2,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Toan tu tim kiem va danh gia thong tin',
    trapTag: 'Nham dau tru (-) la uu tien tu khoa va tin tuong tuyet doi dinh dang PDF',
    title: 'Phân tích câu truy vấn tìm kiếm nâng cao',
    question:
      'Một học sinh nhập truy vấn `"biến đổi khí hậu" -quảng_cáo site:edu.vn filetype:pdf` vào thanh tìm kiếm. Xét các nhận định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Cặp dấu ngoặc kép quanh `"biến đổi khí hậu"` yêu cầu kết quả phải chứa chính xác cụm từ đó theo đúng thứ tự.',
        isCorrect: true,
        explain: 'Đúng. Dấu ngoặc kép thực hiện tìm kiếm khớp chính xác cụm từ.',
      },
      {
        subId: 'b',
        statement:
          'Dấu trừ trong `-quảng_cáo` yêu cầu máy tìm kiếm ưu tiên đưa các trang có từ `quảng_cáo` lên đầu danh sách.',
        isCorrect: false,
        explain: 'Sai. Dấu trừ `-` đặt sát trước từ khóa dùng để loại trừ các kết quả có chứa từ khóa đó.',
      },
      {
        subId: 'c',
        statement:
          'Toán tử `site:edu.vn` giới hạn phạm vi tìm kiếm trong các trang web thuộc hệ thống tên miền `.edu.vn`.',
        isCorrect: true,
        explain: 'Đúng. `site:edu.vn` chỉ trả về các trang có tên miền kết thúc bằng `.edu.vn`.',
      },
      {
        subId: 'd',
        statement:
          'Toán tử `filetype:pdf` bảo đảm mọi tài liệu trả về đều đã qua phản biện khoa học và chính xác tuyệt đối.',
        isCorrect: false,
        explain: 'Sai. `filetype:pdf` chỉ lọc định dạng tệp, người dùng vẫn phải tự kiểm chứng tác giả, nguồn gốc và tính xác thực của nội dung.',
      },
    ],
    explanation:
      'a) Đúng, b) Sai (dấu `-` để loại trừ), c) Đúng, d) Sai (định dạng PDF không đảm bảo độ tin cậy nội dung).',
  },
  {
    id: 'g11-tin-19',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 2,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Tinh dung luong luu tru dam may',
    trapTag: 'Quen tru phan dung luong da su dung truoc khi chia',
    title: 'Tính số tệp ảnh tối đa có thể tải lên đám mây',
    question:
      'Một tài khoản lưu trữ đám mây có tổng dung lượng $15\\text{ GB}$, hiện đã dùng $11{,}4\\text{ GB}$. Nhóm học sinh cần tải lên các tệp tư liệu có dung lượng bằng nhau là $120\\text{ MB}$ mỗi tệp (quy ước $1\\text{ GB} = 1000\\text{ MB}$ theo chuẩn nhà cung cấp dịch vụ). Hỏi nhóm có thể tải lên tối đa bao nhiêu tệp như vậy vào dung lượng còn trống?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '30',
    explanation:
      'Dung lượng còn trống là $15 - 11{,}4 = 3{,}6\\text{ GB} = 3600\\text{ MB}$. Số tệp tối đa tải lên được là $\\frac{3600}{120} = 30$ tệp.',
  },
  {
    id: 'g11-tin-20',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 2,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Phan tich tinh huong Phishing nang cao',
    trapTag: 'Tin vao bieu tuong o khoa HTTPS va nham subdomain voi ten mien goc',
    title: 'Phân tích rủi ro bảo mật từ email giả mạo ngân hàng',
    question:
      'An nhận được email từ `support@bank-vn-security.xyz` cảnh báo "Tài khoản sẽ bị khóa sau 2 giờ", kèm liên kết `https://login-bankvn.com.verify-user.net` yêu cầu nhập mật khẩu và mã OTP SMS (An đã bật 2FA qua SMS). Xét các đánh giá sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Giao thức `https://` ở đầu địa chỉ liên kết khẳng định đây chắc chắn là trang web chính thức của ngân hàng.',
        isCorrect: false,
        explain: 'Sai. HTTPS chỉ cho biết kết nối giữa trình duyệt và máy chủ được mã hóa; kẻ lừa đảo hoàn toàn có thể gắn chứng chỉ SSL/TLS cho tên miền giả mạo.',
      },
      {
        subId: 'b',
        statement:
          'Tên miền gốc thực sự của liên kết trên là `verify-user.net`, còn `login-bankvn.com` chỉ là tên miền phụ (subdomain) nhằm đánh lừa thị giác.',
        isCorrect: true,
        explain: 'Đúng. Khi đọc URL, tên miền gốc nằm ngay trước dấu `/` đầu tiên của đường dẫn: đó là `verify-user.net`.',
      },
      {
        subId: 'c',
        statement:
          'Nếu An nhập cả mật khẩu lẫn mã OTP SMS vào trang giả mạo đó, cơ chế 2FA vẫn có thể bị kẻ gian vượt qua ngay lập tức.',
        isCorrect: true,
        explain: 'Đúng. Kẻ tấn công có thể chuyển tiếp ngay mật khẩu và mã OTP theo thời gian thực để chiếm phiên đăng nhập thật.',
      },
      {
        subId: 'd',
        statement:
          'Cách xử lí an toàn là không bấm liên kết, tự mở ứng dụng chính thức hoặc gọi tổng đài ngân hàng để xác minh, đồng thời đánh dấu email là lừa đảo.',
        isCorrect: true,
        explain: 'Đúng. Luôn xác minh qua kênh chính thức độc lập thay vì tương tác với đường dẫn lạ trong email.',
      },
    ],
    explanation:
      'a) Sai (HTTPS không chứng minh chủ sở hữu hợp pháp), b) Đúng (`verify-user.net` là tên miền gốc), c) Đúng (real-time phishing vượt 2FA SMS), d) Đúng.',
  },
  {
    id: 'g11-tin-21',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 2,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Do manh mat khau va tan cong vet can',
    trapTag: 'Tinh sai so to hop khi chu so duoc phep lap lai (10^4 vs P(10,4))',
    title: 'Thời gian dò mã PIN bằng tấn công vét cạn (Brute-force)',
    question:
      'Một thiết bị thử nghiệm dùng mã PIN gồm $4$ kí tự, mỗi kí tự là một chữ số từ `0` đến `9` (được phép lặp lại). Nếu công cụ tấn công vét cạn (brute-force) thử được $250$ mã PIN mỗi giây và hệ thống không khóa sau khi nhập sai, thì trong trường hợp xấu nhất (thử hết toàn bộ không gian mã PIN), công cụ cần bao nhiêu giây?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '40',
    explanation:
      'Mỗi vị trí có $10$ cách chọn chữ số nên tổng số mã PIN có thể tạo ra là $10^4 = 10\\,000$. Với tốc độ $250$ mã/giây, thời gian trong trường hợp xấu nhất là $\\frac{10\\,000}{250} = 40$ giây.',
  },

  // =========================================================================
  // CHƯƠNG 3 (HK1): CƠ SỞ DỮ LIỆU & MÔ HÌNH DỮ LIỆU QUAN HỆ (11 câu)
  // =========================================================================
  {
    id: 'g11-tin-22',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 3,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'He quan tri CSDL',
    trapTag: 'Nham lan giua CSDL (tap du lieu) voi HQTCSDL (phan mem)',
    title: 'Khái niệm Hệ quản trị cơ sở dữ liệu (HQTCSDL)',
    question:
      'Phát biểu nào sau đây mô tả đúng nhất về **Hệ quản trị cơ sở dữ liệu (DBMS)**?',
    defaultPoints: 0.25,
    choices: [
      {
        key: 'A',
        content: 'Phần mềm cung cấp môi trường thuận lợi và hiệu quả để tạo lập, lưu trữ, cập nhật và khai thác cơ sở dữ liệu.',
      },
      { key: 'B', content: 'Tập hợp các tệp văn bản rời rạc được lưu trên đĩa cứng cá nhân.' },
      { key: 'C', content: 'Thiết bị phần cứng chuyên dụng dùng để sao chép tín hiệu mạng.' },
      { key: 'D', content: 'Một bảng tính điện tử chỉ chứa duy nhất một trang tính không có liên kết.' },
    ],
    correctChoice: 'A',
    explanation:
      'Hệ quản trị CSDL (như MySQL, PostgreSQL, SQL Server) là hệ phần mềm giúp định nghĩa cấu trúc, lưu trữ, bảo mật, cập nhật và truy vấn CSDL.',
  },
  {
    id: 'g11-tin-23',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 3,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Cau truc bang quan he',
    trapTag: 'Nham lan giua hang (ban ghi) va cot (truong/thuoc tinh)',
    title: 'Bảng, bản ghi và trường trong mô hình quan hệ',
    question:
      'Trong một bảng của cơ sở dữ liệu quan hệ, mỗi **hàng** (ngoại trừ hàng tiêu đề) được gọi là gì và biểu diễn điều gì?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Một trường (Field), biểu diễn một thuộc tính của đối tượng.' },
      { key: 'B', content: 'Một miền giá trị (Domain), quy định kiểu dữ liệu của bảng.' },
      { key: 'C', content: 'Một lược đồ liên kết (Schema), mô tả quan hệ giữa hai cơ sở dữ liệu.' },
      { key: 'D', content: 'Một bản ghi (Record/Tuple), lưu trữ tập hợp thông tin về một đối tượng cụ thể.' },
    ],
    correctChoice: 'D',
    explanation:
      'Trong bảng quan hệ: cột là trường/thuộc tính (Field/Attribute), còn mỗi hàng là một bản ghi/bộ (Record/Tuple) mô tả một đối tượng (thực thể) cụ thể.',
  },
  {
    id: 'g11-tin-24',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 3,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Khoa chinh Primary Key',
    trapTag: 'Cho rang khoa chinh duoc phep nhan gia tri NULL',
    title: 'Tính chất bắt buộc của Khóa chính',
    question:
      'Khóa chính (Primary Key) của một bảng trong cơ sở dữ liệu quan hệ phải đồng thời thỏa mãn hai điều kiện bắt buộc nào?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Luôn có kiểu số nguyên tự tăng và cho phép để trống (`NULL`).' },
      { key: 'B', content: 'Giá trị không được trùng lặp giữa các bản ghi (duy nhất) và không được rỗng (`NOT NULL`).' },
      { key: 'C', content: 'Phải gồm ít nhất hai cột ghép lại và luôn chứa chuỗi kí tự.' },
      { key: 'D', content: 'Chỉ cần duy nhất, vẫn cho phép nhiều bản ghi mang giá trị `NULL`.' },
    ],
    correctChoice: 'B',
    explanation:
      'Để định danh duy nhất mỗi bản ghi trong bảng, khóa chính bắt buộc có giá trị duy nhất (UNIQUE) và không được nhận giá trị rỗng (NOT NULL).',
  },
  {
    id: 'g11-tin-25',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 3,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Khoa ngoai va toan ven tham chieu',
    trapTag: 'Dao chieu tham chieu giua bang cha va bang con',
    title: 'Ràng buộc toàn vẹn tham chiếu của khóa ngoài',
    question:
      'Cho hai bảng `LOP(MaLop, TenLop)` và `HOC_SINH(MaHS, HoTen, MaLop)` với `MaLop` là khóa chính của `LOP` đồng thời là khóa ngoài trong `HOC_SINH`. Ràng buộc toàn vẹn tham chiếu yêu cầu điều nào sau đây?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Mọi `MaLop` trong bảng `LOP` bắt buộc phải xuất hiện ít nhất một lần trong bảng `HOC_SINH`.' },
      { key: 'B', content: 'Giá trị `MaLop` trong bảng `HOC_SINH` không được phép lặp lại giữa hai học sinh khác nhau.' },
      {
        key: 'C',
        content: 'Mọi giá trị khác `NULL` của cột `MaLop` trong bảng `HOC_SINH` đều phải tồn tại trong cột khóa chính `MaLop` của bảng `LOP`.',
      },
      { key: 'D', content: 'Số bản ghi của bảng `HOC_SINH` phải luôn bằng đúng số bản ghi của bảng `LOP`.' },
    ],
    correctChoice: 'C',
    explanation:
      'Toàn vẹn tham chiếu quy định mỗi giá trị khóa ngoài (nếu khác NULL) ở bảng tham chiếu (`HOC_SINH`) phải khớp với một giá trị khóa chính đang tồn tại ở bảng được tham chiếu (`LOP`). Một lớp mới mở có thể chưa có học sinh nào, và nhiều học sinh cùng học một lớp.',
  },
  {
    id: 'g11-tin-26',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 3,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Lien ket nhieu-nhieu n-n',
    trapTag: 'Gop nhieu ma vao chung mot o du lieu gay vi pham chuan 1NF',
    title: 'Biểu diễn mối quan hệ nhiều – nhiều (n-n)',
    question:
      'Trong hệ thống quản lí trường học, mỗi học sinh có thể tham gia nhiều câu lạc bộ và mỗi câu lạc bộ có nhiều học sinh tham gia (quan hệ $n - n$). Cách thiết kế chuẩn trong mô hình dữ liệu quan hệ là gì?',
    defaultPoints: 0.25,
    choices: [
      {
        key: 'A',
        content: 'Tạo thêm một bảng trung gian (ví dụ `THAM_GIA_CLB(MaHS, MaCLB, NgayThamGia)`) chứa hai khóa ngoài tham chiếu về `HOC_SINH` và `CAU_LAC_BO`.',
      },
      { key: 'B', content: 'Lưu danh sách tất cả các mã câu lạc bộ cách nhau bằng dấu phẩy vào một cột duy nhất của bảng `HOC_SINH`.' },
      { key: 'C', content: 'Tạo 20 cột `MaCLB_1`, `MaCLB_2`, …, `MaCLB_20` cố định trong bảng `HOC_SINH`.' },
      { key: 'D', content: 'Gộp toàn bộ thuộc tính của học sinh và câu lạc bộ vào chung một bảng duy nhất.' },
    ],
    correctChoice: 'A',
    explanation:
      'Trong CSDL quan hệ, mối quan hệ $n - n$ luôn được tách thành hai mối quan hệ $1 - n$ thông qua một bảng trung gian (bảng liên kết) mang khóa ngoài trỏ về hai bảng thực thể chính.',
  },
  {
    id: 'g11-tin-27',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 3,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Khoa chinh va khoa ung vien',
    trapTag: 'Chon HoTen lam khoa chinh hoac cho phep trung khoa chinh',
    title: 'Đánh giá lựa chọn khóa chính cho bảng Độc giả',
    question:
      'Cho bảng `DOC_GIA(MaDG, HoTen, CCCD, NgaySinh, Email)` quản lí độc giả của thư viện. Xét các phát biểu sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Bảng có thể có nhiều khóa ứng viên (như `MaDG` và `CCCD`), nhưng ta chỉ chọn một khóa làm khóa chính (Primary Key).',
        isCorrect: true,
        explain: 'Đúng. Một bảng có thể có nhiều khóa ứng viên (khóa tiềm năng) nhưng chỉ định duy nhất một khóa chính.',
      },
      {
        subId: 'b',
        statement:
          'Thuộc tính `HoTen` là lựa chọn tốt nhất làm khóa chính vì mọi độc giả đều có họ và tên đầy đủ.',
        isCorrect: false,
        explain: 'Sai. Nhiều độc giả khác nhau có thể trùng họ và tên nên `HoTen` không đảm bảo tính duy nhất.',
      },
      {
        subId: 'c',
        statement:
          'Nếu `MaDG` được khai báo là khóa chính, HQTCSDL sẽ từ chối chèn bản ghi mới có `MaDG` mang giá trị `NULL`.',
        isCorrect: true,
        explain: 'Đúng. Ràng buộc toàn vẹn thực thể cấm khóa chính nhận giá trị `NULL`.',
      },
      {
        subId: 'd',
        statement:
          'Hai bản ghi trong bảng `DOC_GIA` vẫn được phép trùng `MaDG` miễn là giá trị `CCCD` và `Email` của chúng khác nhau.',
        isCorrect: false,
        explain: 'Sai. Giá trị khóa chính bắt buộc duy nhất trên toàn bảng, không cho phép trùng lặp dưới bất kì hình thức nào.',
      },
    ],
    explanation:
      'a) Đúng, b) Sai (`HoTen` có thể trùng), c) Đúng (khóa chính cấm NULL), d) Sai (khóa chính cấm trùng lặp).',
  },
  {
    id: 'g11-tin-28',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 3,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Bat thuong khi xoa va toan ven tham chieu',
    trapTag: 'Tuong rang xoa o bang cha luon thanh cong tu do',
    title: 'Xử lí thao tác xóa bản ghi đang được khóa ngoài tham chiếu',
    question:
      'Cho bảng `LOP(MaLop, TenLop)` có dòng `(\'11A1\', \'Lớp 11A1\')` và bảng `HOC_SINH(MaHS, HoTen, MaLop)` đang có 35 học sinh mang `MaLop = \'11A1\'`. Với ràng buộc khóa ngoài chuẩn (không bật xóa dây chuyền `CASCADE`), điều gì xảy ra khi thực hiện lệnh xóa dòng `MaLop = \'11A1\'` ở bảng `LOP`?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'HQTCSDL tự động xóa dòng ở bảng `LOP` và để nguyên 35 học sinh trỏ tới mã lớp không tồn tại.' },
      {
        key: 'B',
        content: 'HQTCSDL từ chối thao tác xóa và báo lỗi vi phạm ràng buộc toàn vẹn tham chiếu.',
      },
      { key: 'C', content: 'HQTCSDL tự động đổi tên bảng `HOC_SINH` để tránh lỗi.' },
      { key: 'D', content: 'HQTCSDL tự động chuyển 35 học sinh sang một lớp ngẫu nhiên khác.' },
    ],
    correctChoice: 'B',
    explanation:
      'Khi bảng con (`HOC_SINH`) vẫn còn bản ghi tham chiếu đến khóa chính `\'11A1\'` của bảng cha (`LOP`), HQTCSDL theo mặc định (`RESTRICT`/`NO ACTION`) sẽ chặn thao tác xóa để ngăn dữ liệu mồ côi.',
  },
  {
    id: 'g11-tin-29',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 3,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Thiet ke luoc do CSDL thu vien',
    trapTag: 'Chon cap (MaBD, MaSach) lam khoa chinh khi muon nhieu lan',
    title: 'Phân tích thiết kế lược đồ CSDL quản lí thư viện',
    question:
      'Một trường THPT thiết kế CSDL thư viện gồm 3 bảng: `SACH(MaSach, TenSach, TacGia, NamXB)`, `BAN_DOC(MaBD, HoTen, Lop)` và `PHIEU_MUON(MaPhieu, MaBD, MaSach, NgayMuon, NgayTra)` (trong đó `MaBD` và `MaSach` là các khóa ngoài). Xét các nhận định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Mối quan hệ giữa `BAN_DOC` và `PHIEU_MUON` là quan hệ $1 - n$ (một bạn đọc có thể lập nhiều phiếu mượn, mỗi phiếu thuộc về đúng một bạn đọc).',
        isCorrect: true,
        explain: 'Đúng. Khóa chính `MaBD` của `BAN_DOC` xuất hiện làm khóa ngoài ở bảng `PHIEU_MUON`, tạo liên kết $1 - n$.',
      },
      {
        subId: 'b',
        statement:
          'Nếu cho phép một bạn đọc mượn lại cùng một đầu sách vào các ngày khác nhau thì chỉ cần chọn cặp `(MaBD, MaSach)` làm khóa chính của `PHIEU_MUON` là đủ.',
        isCorrect: false,
        explain: 'Sai. Nếu mượn lại cùng cuốn sách ở ngày khác, cặp `(MaBD, MaSach)` sẽ bị lặp lại và vi phạm khóa chính; cần dùng `MaPhieu` hoặc thêm `NgayMuon`.',
      },
      {
        subId: 'c',
        statement:
          'Việc lưu thêm cột `HoTen` và `Lop` của bạn đọc trực tiếp vào bảng `PHIEU_MUON` sẽ gây dư thừa dữ liệu và dễ phát sinh bất thường khi cập nhật (khi bạn đọc chuyển lớp).',
        isCorrect: true,
        explain: 'Đúng. Thông tin bạn đọc đã có trong `BAN_DOC`, lặp lại ở `PHIEU_MUON` gây dư thừa và mất nhất quán khi sửa.',
      },
      {
        subId: 'd',
        statement:
          'Có thể chèn phiếu mượn mới với `MaSach = \'S999\'` dù mã `\'S999\'` chưa có trong bảng `SACH`, miễn là `MaPhieu` chưa bị trùng.',
        isCorrect: false,
        explain: 'Sai. Hành động này vi phạm ràng buộc khóa ngoài `PHIEU_MUON.MaSach -> SACH.MaSach`.',
      },
    ],
    explanation:
      'a) Đúng, b) Sai (cặp `(MaBD, MaSach)` không phân biệt các lần mượn khác ngày), c) Đúng, d) Sai (vi phạm toàn vẹn tham chiếu).',
  },
  {
    id: 'g11-tin-30',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 3,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Khoa chinh to hop',
    trapTag: 'Thieu thuoc tinh HocKy hoac NamHoc trong khoa to hop',
    title: 'Xác định khóa chính tổ hợp tối thiểu cho bảng điểm',
    question:
      'Xét bảng `BANG_DIEM(MaHS, MaMon, HocKy, NamHoc, DiemTB)` quản lí điểm trung bình môn của học sinh xuyên suốt 3 năm THPT (lớp 10, 11, 12). Biết mỗi học sinh học nhiều môn trong mỗi học kì của mỗi năm học, và mỗi môn học trong một học kì của một năm học chỉ có duy nhất một giá trị `DiemTB`. Tập thuộc tính tối thiểu nào sau đây phù hợp làm **khóa chính** cho bảng?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`(MaHS, MaMon)`' },
      { key: 'B', content: '`(MaHS, MaMon, HocKy)`' },
      { key: 'C', content: '`(MaHS, HocKy, NamHoc)`' },
      { key: 'D', content: '`(MaHS, MaMon, HocKy, NamHoc)`' },
    ],
    correctChoice: 'D',
    explanation:
      'Cùng một học sinh học cùng một môn (vd Toán) ở cả HK1 và HK2, và học qua nhiều năm học (lớp 10, 11, 12). Do đó phải kết hợp đủ 4 thuộc tính `(MaHS, MaMon, HocKy, NamHoc)` mới xác định duy nhất từng dòng điểm.',
  },
  {
    id: 'g11-tin-31',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 3,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Kiem tra rang buoc PK FK UNIQUE NOT NULL',
    trapTag: 'Bo quen ban ghi co san hoac khong kiem tra rang buoc UNIQUE tuan tu',
    title: 'Đếm số bản ghi hợp lệ sau chuỗi thao tác chèn có ràng buộc',
    question:
      'Cho bảng `KHOA(MaKhoa, TenKhoa)` có 2 dòng: `(\'K01\', \'Toán\')`, `(\'K02\', \'Tin\')`. Bảng `GIAO_VIEN(MaGV, HoTen, Email, MaKhoa)` có khóa chính `MaGV`, cột `Email` có ràng buộc `UNIQUE` và `NOT NULL`, cột `MaKhoa` là khóa ngoài tham chiếu `KHOA(MaKhoa)` (`NOT NULL`). Hiện `GIAO_VIEN` đã có sẵn 1 bản ghi: `(\'GV01\', \'An\', \'an@school.vn\', \'K01\')`. Thực hiện chèn tuần tự 6 bản ghi sau (bỏ qua các bản ghi lỗi):\n1. `(\'GV02\', \'Binh\', \'binh@school.vn\', \'K02\')`\n2. `(\'GV01\', \'Chi\', \'chi@school.vn\', \'K01\')`\n3. `(\'GV03\', \'Dung\', \'binh@school.vn\', \'K01\')`\n4. `(\'GV04\', \'Em\', \'em@school.vn\', \'K03\')`\n5. `(\'GV05\', \'Giang\', NULL, \'K02\')`\n6. `(\'GV06\', \'Ha\', \'ha@school.vn\', \'K01\')`\nSau khi thực hiện xong, bảng `GIAO_VIEN` có tổng cộng bao nhiêu bản ghi?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '3',
    explanation:
      'Ban đầu có 1 bản ghi (`GV01`). Kiểm tra từng lệnh: (1) `GV02` hợp lệ (tổng 2); (2) lỗi trùng PK `GV01`; (3) lỗi trùng UNIQUE `Email` với `GV02`; (4) lỗi khóa ngoài `K03` không tồn tại trong `KHOA`; (5) lỗi `Email` là `NULL`; (6) `GV06` hợp lệ (tổng 3). Kết quả là `3` bản ghi.',
  },
  {
    id: 'g11-tin-32',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 3,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Dem khoa ngoai trong luoc do chuan hoa',
    trapTag: 'Bo sot mot khoa ngoai trong bang trung gian CHI_TIET_HD',
    title: 'Đếm tổng số khóa ngoài trong lược đồ quản lí bán hàng',
    question:
      'Cho lược đồ CSDL quản lí bán hàng gồm 5 bảng đã chuẩn hóa:\n- `DANH_MUC(MaDM, TenDM)`\n- `KHACH_HANG(MaKH, TenKH, SDT)`\n- `SAN_PHAM(MaSP, TenSP, DonGia, MaDM)` (mỗi sản phẩm thuộc 1 danh mục)\n- `HOA_DON(MaHD, NgayLap, MaKH)` (mỗi hóa đơn do 1 khách hàng lập)\n- `CHI_TIET_HD(MaHD, MaSP, SoLuong)` (lưu các sản phẩm trong mỗi hóa đơn)\nToàn bộ lược đồ 5 bảng trên có tổng cộng bao nhiêu khóa ngoài (Foreign Key)?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '4',
    explanation:
      'Đếm số khóa ngoài theo từng bảng: `DANH_MUC` (0), `KHACH_HANG` (0), `SAN_PHAM` có 1 (`MaDM`), `HOA_DON` có 1 (`MaKH`), `CHI_TIET_HD` có 2 (`MaHD` và `MaSP`). Tổng cộng có $1 + 1 + 2 = 4$ khóa ngoài.',
  },

  // =========================================================================
  // CHƯƠNG 4 (HK2): NGÔN NGỮ TRUY VẤN SQL, BẢO MẬT & QUẢN TRỊ CSDL (12 câu)
  // =========================================================================
  {
    id: 'g11-tin-33',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'SQL SELECT DISTINCT',
    trapTag: 'Nham lan DISTINCT voi ORDER BY hoac LIMIT',
    title: 'Ý nghĩa từ khóa DISTINCT trong SQL',
    question:
      'Trong câu lệnh truy vấn SQL `SELECT DISTINCT Lop FROM HOC_SINH;`, từ khóa `DISTINCT` có tác dụng gì?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Sắp xếp danh sách lớp theo thứ tự bảng chữ cái giảm dần.' },
      { key: 'B', content: 'Loại bỏ các giá trị trùng lặp, chỉ giữ lại mỗi giá trị lớp khác nhau một lần.' },
      { key: 'C', content: 'Đếm tổng số học sinh của từng lớp.' },
      { key: 'D', content: 'Xóa vĩnh viễn các bản ghi bị trùng tên lớp trong bảng gốc.' },
    ],
    correctChoice: 'B',
    explanation:
      '`SELECT DISTINCT` lọc bỏ các dòng trùng lặp trong tập kết quả trả về mà không làm thay đổi dữ liệu gốc của bảng.',
  },
  {
    id: 'g11-tin-34',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Phan quyen SQL GRANT',
    trapTag: 'Nham lan GRANT (cap quyen) voi CREATE hoac UPDATE',
    title: 'Câu lệnh cấp quyền truy cập trong SQL',
    question:
      'Trong ngôn ngữ SQL, câu lệnh nào sau đây được dùng để **cấp quyền** truy cập (như quyền xem `SELECT`, cập nhật `UPDATE`) trên bảng dữ liệu cho một người dùng?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`ALTER`' },
      { key: 'B', content: '`INSERT`' },
      { key: 'C', content: '`GRANT`' },
      { key: 'D', content: '`TRUNCATE`' },
    ],
    correctChoice: 'C',
    explanation:
      'Nhóm lệnh điều khiển dữ liệu (DCL) trong SQL gồm `GRANT` để cấp quyền và `REVOKE` để thu hồi quyền đối với người dùng/vai trò.',
  },
  {
    id: 'g11-tin-35',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'SQL ORDER BY',
    trapTag: 'Nham ASC (tang dan) voi DESC (giam dan)',
    title: 'Sắp xếp giảm dần bằng ORDER BY',
    question:
      'Để sắp xếp kết quả truy vấn theo cột `DiemTB` theo thứ tự **giảm dần** trong SQL, ta viết mệnh đề nào sau đây?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`GROUP BY DiemTB DESC`' },
      { key: 'B', content: '`ORDER BY DiemTB ASC`' },
      { key: 'C', content: '`SORT BY DiemTB DOWN`' },
      { key: 'D', content: '`ORDER BY DiemTB DESC`' },
    ],
    correctChoice: 'D',
    explanation:
      'Mệnh đề `ORDER BY <cột> DESC` sắp xếp kết quả giảm dần (Descending); mặc định hoặc `ASC` sắp xếp tăng dần (Ascending).',
  },
  {
    id: 'g11-tin-36',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'SQL WHERE va HAVING',
    trapTag: 'Dung ham tong hop COUNT/AVG trong menh de WHERE',
    title: 'Phân biệt mệnh đề WHERE và HAVING trong SQL',
    question:
      'Sự khác biệt cơ bản giữa mệnh đề `WHERE` và mệnh đề `HAVING` trong câu lệnh `SELECT` có `GROUP BY` là gì?',
    defaultPoints: 0.25,
    choices: [
      {
        key: 'A',
        content: '`WHERE` lọc các bản ghi riêng lẻ trước khi gom nhóm; `HAVING` lọc các nhóm sau khi gom nhóm (có thể chứa hàm tổng hợp như `COUNT`, `SUM`, `AVG`).',
      },
      { key: 'B', content: '`WHERE` dùng cho dữ liệu kiểu số, còn `HAVING` chỉ dùng cho dữ liệu kiểu văn bản.' },
      { key: 'C', content: '`HAVING` luôn thực thi trước `WHERE` để tăng tốc độ truy vấn.' },
      { key: 'D', content: '`WHERE` và `HAVING` hoàn toàn giống nhau, có thể thay thế cho nhau trong mọi truy vấn.' },
    ],
    correctChoice: 'A',
    explanation:
      'Thứ tự xử lí logic của truy vấn SQL là: `FROM` $\\rightarrow$ `WHERE` (lọc từng dòng) $\\rightarrow$ `GROUP BY` (gom nhóm) $\\rightarrow$ `HAVING` (lọc nhóm theo điều kiện hàm tổng hợp) $\\rightarrow$ `SELECT` $\\rightarrow$ `ORDER BY`.',
  },
  {
    id: 'g11-tin-37',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'SQL INNER JOIN',
    trapTag: 'Thieu dieu kien ket noi ON trong INNER JOIN',
    title: 'Kết nối hai bảng bằng INNER JOIN',
    question:
      'Cho hai bảng `LOP(MaLop, TenLop)` và `HOC_SINH(MaHS, HoTen, MaLop)`. Câu lệnh SQL nào sau đây lấy ra họ tên học sinh và tên lớp của tất cả học sinh thuộc lớp `\'11A1\'`?',
    defaultPoints: 0.25,
    choices: [
      {
        key: 'A',
        content: '`SELECT HoTen, TenLop FROM HOC_SINH INNER JOIN LOP WHERE TenLop = \'11A1\';`',
      },
      {
        key: 'B',
        content:
          '`SELECT HOC_SINH.HoTen, LOP.TenLop FROM HOC_SINH INNER JOIN LOP ON HOC_SINH.MaLop = LOP.MaLop WHERE LOP.TenLop = \'11A1\';`',
      },
      {
        key: 'C',
        content: '`SELECT HoTen, TenLop FROM HOC_SINH GROUP BY LOP.MaLop HAVING TenLop = \'11A1\';`',
      },
      {
        key: 'D',
        content:
          '`SELECT HOC_SINH.HoTen, LOP.TenLop FROM HOC_SINH INNER JOIN LOP ON HOC_SINH.HoTen = LOP.TenLop WHERE LOP.TenLop = \'11A1\';`',
      },
    ],
    correctChoice: 'B',
    explanation:
      '`INNER JOIN` cần điều kiện liên kết `ON` theo cặp khóa ngoài – khóa chính tương ứng (`HOC_SINH.MaLop = LOP.MaLop`), sau đó lọc bằng `WHERE LOP.TenLop = \'11A1\'`.',
  },
  {
    id: 'g11-tin-38',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Bao mat va quan tri CSDL',
    trapTag: 'Nham REVOKE voi GRANT va quen nguy hiem cua DELETE khong co WHERE',
    title: 'Bảo mật, phân quyền và quản trị CSDL',
    question:
      'Xét các phát biểu sau về quản trị, bảo mật và sao lưu cơ sở dữ liệu:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Nguyên tắc đặc quyền tối thiểu (Least Privilege) yêu cầu chỉ cấp cho mỗi người dùng đúng các quyền cần thiết cho nhiệm vụ của họ.',
        isCorrect: true,
        explain: 'Đúng. Nguyên tắc này hạn chế tối đa thiệt hại nếu tài khoản bị lộ hoặc người dùng thao tác nhầm.',
      },
      {
        subId: 'b',
        statement:
          'Câu lệnh `REVOKE SELECT ON HOC_SINH FROM user_gv;` dùng để cấp bổ sung quyền xem bảng `HOC_SINH` cho tài khoản `user_gv`.',
        isCorrect: false,
        explain: 'Sai. `REVOKE` dùng để thu hồi quyền đã cấp; muốn cấp quyền phải dùng `GRANT`.',
      },
      {
        subId: 'c',
        statement:
          'Sao lưu dữ liệu (Backup) định kì và lưu trữ ở vị trí tách biệt giúp phục hồi CSDL khi hỏng ổ cứng hoặc xóa nhầm dữ liệu.',
        isCorrect: true,
        explain: 'Đúng. Backup là tuyến phòng thủ thiết yếu cho khả năng phục hồi (Recovery) của hệ CSDL.',
      },
      {
        subId: 'd',
        statement:
          'Nếu chạy câu lệnh `DELETE FROM HOC_SINH;` mà quên mệnh đề `WHERE`, HQTCSDL chỉ xóa bản ghi đầu tiên của bảng.',
        isCorrect: false,
        explain: 'Sai. Lệnh `DELETE` không có điều kiện `WHERE` sẽ xóa toàn bộ các bản ghi hiện có trong bảng.',
      },
    ],
    explanation:
      'a) Đúng, b) Sai (`REVOKE` để thu hồi quyền), c) Đúng, d) Sai (`DELETE` không có `WHERE` xóa sạch mọi dòng).',
  },
  {
    id: 'g11-tin-39',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'SQL WHERE + GROUP BY + AVG',
    trapTag: 'Tinh AVG truoc khi loc dieu kien WHERE Diem >= 8',
    title: 'Tính kết quả truy vấn WHERE kết hợp GROUP BY và AVG',
    question:
      'Cho bảng `DIEM_TIN(MaHS, Lop, Diem)` gồm 6 bản ghi: `(\'HS01\',\'11A1\',8)`, `(\'HS02\',\'11A1\',9)`, `(\'HS03\',\'11A2\',7)`, `(\'HS04\',\'11A1\',10)`, `(\'HS05\',\'11A2\',9)`, `(\'HS06\',\'11A2\',8)`. Thực hiện truy vấn:\n```sql\nSELECT Lop, AVG(Diem) AS DiemTB\nFROM DIEM_TIN\nWHERE Diem >= 8\nGROUP BY Lop;\n```\nGiá trị `DiemTB` trả về cho lớp `\'11A1\'` và lớp `\'11A2\'` lần lượt là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`11A1`: `9.0` và `11A2`: `8.0`' },
      { key: 'B', content: '`11A1`: `8.5` và `11A2`: `8.5`' },
      { key: 'C', content: '`11A1`: `9.0` và `11A2`: `8.5`' },
      { key: 'D', content: '`11A1`: `9.5` và `11A2`: `8.0`' },
    ],
    correctChoice: 'C',
    explanation:
      'Mệnh đề `WHERE Diem >= 8` loại bỏ `HS03` (điểm 7) trước khi gom nhóm. Nhóm `11A1` còn 3 bản ghi $(8, 9, 10) \\Rightarrow \\text{AVG} = \\frac{27}{3} = 9.0$. Nhóm `11A2` còn 2 bản ghi $(9, 8) \\Rightarrow \\text{AVG} = \\frac{17}{2} = 8.5$.',
  },
  {
    id: 'g11-tin-40',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Truy van SELECT va DML tren bang du lieu',
    trapTag: 'Dem nham DISTINCT hoac bo qua dieu kien TonKho > 0',
    title: 'Kiểm tra kết quả các câu lệnh SQL trên bảng Sản phẩm',
    question:
      'Cho bảng `SAN_PHAM(MaSP, TenSP, Loai, Gia, TonKho)` có 5 bản ghi:\n- `(\'SP1\', \'Chuột\', \'PhuKien\', 200, 10)`\n- `(\'SP2\', \'Bàn phím\', \'PhuKien\', 500, 5)`\n- `(\'SP3\', \'Màn hình\', \'ThietBi\', 3000, 2)`\n- `(\'SP4\', \'Tai nghe\', \'PhuKien\', 400, 0)`\n- `(\'SP5\', \'Loa\', \'ThietBi\', 800, 4)`\nXét kết quả độc lập của từng câu lệnh SQL sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Truy vấn `SELECT COUNT(*) FROM SAN_PHAM WHERE Loai = \'PhuKien\' AND TonKho > 0;` trả về giá trị `2`.',
        isCorrect: true,
        explain: 'Đúng. Có 2 sản phẩm thỏa mãn cả hai điều kiện là `SP1` (TonKho=10) và `SP2` (TonKho=5); `SP4` có TonKho=0 bị loại.',
      },
      {
        subId: 'b',
        statement:
          'Truy vấn `SELECT DISTINCT Loai FROM SAN_PHAM;` trả về `5` dòng kết quả.',
        isCorrect: false,
        explain: 'Sai. Cột `Loai` chỉ có 2 giá trị phân biệt là `\'PhuKien\'` và `\'ThietBi\'`, nên truy vấn trả về `2` dòng.',
      },
      {
        subId: 'c',
        statement:
          'Truy vấn `SELECT TenSP FROM SAN_PHAM ORDER BY Gia DESC LIMIT 1;` trả về `\'Màn hình\'`.',
        isCorrect: true,
        explain: 'Đúng. Sắp xếp giá giảm dần và lấy 1 dòng đầu tiên cho sản phẩm đắt nhất là `\'Màn hình\'` (giá 3000).',
      },
      {
        subId: 'd',
        statement:
          'Câu lệnh `UPDATE SAN_PHAM SET Gia = Gia * 1.1 WHERE Loai = \'ThietBi\';` tác động làm thay đổi dữ liệu của đúng `2` bản ghi.',
        isCorrect: true,
        explain: 'Đúng. Có đúng 2 sản phẩm thuộc loại `\'ThietBi\'` là `SP3` và `SP5`.',
      },
    ],
    explanation:
      'a) Đúng (`2`), b) Sai (chỉ có `2` loại phân biệt), c) Đúng (`Màn hình`), d) Đúng (`SP3` và `SP5`).',
  },
  {
    id: 'g11-tin-41',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'SQL GROUP BY HAVING',
    trapTag: 'Quen kiem tra dieu kien COUNT(*) >= 2 voi KH4',
    title: 'Đếm số dòng kết quả của truy vấn GROUP BY ... HAVING',
    question:
      'Cho bảng `DON_HANG(MaDH, MaKH, TongTien)` gồm 7 bản ghi: `(1,\'KH1\',150)`, `(2,\'KH2\',400)`, `(3,\'KH1\',350)`, `(4,\'KH3\',200)`, `(5,\'KH2\',100)`, `(6,\'KH3\',250)`, `(7,\'KH4\',600)`. Thực hiện truy vấn:\n```sql\nSELECT MaKH, SUM(TongTien) AS TongChi\nFROM DON_HANG\nGROUP BY MaKH\nHAVING COUNT(*) >= 2 AND SUM(TongTien) >= 500;\n```\nKết quả truy vấn trả về bao nhiêu dòng?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '2',
    explanation:
      'Gom nhóm theo `MaKH`: `KH1` (COUNT=2, SUM=500 $\\rightarrow$ đạt); `KH2` (COUNT=2, SUM=500 $\\rightarrow$ đạt); `KH3` (COUNT=2, SUM=450 < 500 $\\rightarrow$ loại); `KH4` (COUNT=1 < 2, SUM=600 $\\rightarrow$ loại). Vậy có đúng `2` dòng kết quả.',
  },
  {
    id: 'g11-tin-42',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'INNER JOIN va COUNT cot chua NULL',
    trapTag: 'Dem ca gia tri NULL trong COUNT(H.Diem) hoac giu lai lop khong co hoc sinh',
    title: 'Phân tích kết quả INNER JOIN kết hợp COUNT(cột) có NULL',
    question:
      'Cho bảng `LOP(MaLop, TenLop)` gồm `(\'L1\',\'11A1\')`, `(\'L2\',\'11A2\')`, `(\'L3\',\'11A3\')` và bảng `HOC_SINH(MaHS, HoTen, MaLop, Diem)` gồm `(\'H1\',\'An\',\'L1\',8)`, `(\'H2\',\'Binh\',\'L1\',NULL)`, `(\'H3\',\'Chi\',\'L2\',9)`, `(\'H4\',\'Dung\',\'L2\',7)`. Kết quả của truy vấn sau gồm các dòng nào?\n```sql\nSELECT L.TenLop, COUNT(H.Diem) AS SoDiem\nFROM LOP L INNER JOIN HOC_SINH H ON L.MaLop = H.MaLop\nGROUP BY L.TenLop;\n```',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`(\'11A1\', 2)`, `(\'11A2\', 2)`, `(\'11A3\', 0)`' },
      { key: 'B', content: '`(\'11A1\', 1)` và `(\'11A2\', 2)`' },
      { key: 'C', content: '`(\'11A1\', 2)` và `(\'11A2\', 2)`' },
      { key: 'D', content: '`(\'11A1\', 1)`, `(\'11A2\', 2)`, `(\'11A3\', 0)`' },
    ],
    correctChoice: 'B',
    explanation:
      'Thứ nhất, `INNER JOIN` loại bỏ lớp `\'11A3\'` vì không có học sinh nào khớp `MaLop = \'L3\'`. Thứ hai, hàm `COUNT(H.Diem)` bỏ qua giá trị `NULL` (khác với `COUNT(*)`), nên lớp `\'11A1\'` chỉ đếm được `1` điểm hợp lệ (của `H1`) và `\'11A2\'` đếm được `2` điểm.',
  },
  {
    id: 'g11-tin-43',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'SQL INNER JOIN tinh tong doanh thu',
    trapTag: 'Tinh nham ca sach co DonGia = 100 khi dieu kien la < 100',
    title: 'Tính tổng doanh thu từ truy vấn kết nối hai bảng',
    question:
      'Cho bảng `SACH(MaSach, DonGia)` gồm `(\'S1\', 50)`, `(\'S2\', 80)`, `(\'S3\', 100)` và bảng `HOA_DON(MaHD, MaSach, SoLuong)` gồm `(1, \'S1\', 2)`, `(2, \'S2\', 3)`, `(3, \'S1\', 4)`, `(4, \'S3\', 1)`. Thực hiện truy vấn:\n```sql\nSELECT SUM(H.SoLuong * S.DonGia) AS DoanhThu\nFROM HOA_DON H INNER JOIN SACH S ON H.MaSach = S.MaSach\nWHERE S.DonGia < 100;\n```\nGiá trị `DoanhThu` trả về bằng bao nhiêu?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '540',
    explanation:
      'Điều kiện `S.DonGia < 100` loại bỏ `S3` (đơn giá 100). Các hóa đơn hợp lệ sau khi nối bảng là: HD 1 (`S1`: $2 \\times 50 = 100$), HD 2 (`S2`: $3 \\times 80 = 240$), HD 3 (`S1`: $4 \\times 50 = 200$). Tổng doanh thu là $100 + 240 + 200 = 540$.',
  },
  {
    id: 'g11-tin-44',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Chuoi thao tac DML UPDATE DELETE INSERT',
    trapTag: 'Quen rang T4 sau khi tang len 200 se bi xoa boi dieu kien <= 200',
    title: 'Truy vết trạng thái bảng qua chuỗi lệnh UPDATE, DELETE, INSERT',
    question:
      'Bảng `VI_DIEN_TU(MaTK, SoDu)` ban đầu có 4 bản ghi: `(\'T1\', 100)`, `(\'T2\', 250)`, `(\'T3\', 400)`, `(\'T4\', 150)`. Thực hiện tuần tự 3 lệnh SQL sau:\n1. `UPDATE VI_DIEN_TU SET SoDu = SoDu + 50 WHERE SoDu < 200;`\n2. `DELETE FROM VI_DIEN_TU WHERE SoDu <= 200;`\n3. `INSERT INTO VI_DIEN_TU VALUES (\'T5\', 300);`\nCuối cùng chạy `SELECT SUM(SoDu) FROM VI_DIEN_TU;` thì thu được giá trị bao nhiêu?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '950',
    explanation:
      'Bước 1: `T1` tăng $100 \\to 150$, `T4` tăng $150 \\to 200$ (`T2=250`, `T3=400`). Bước 2: xóa các dòng có `SoDu <= 200`, tức xóa cả `T1` (150) và `T4` (200); còn lại `T2` (250) và `T3` (400). Bước 3: thêm `T5` (300). Tổng `SoDu` là $250 + 400 + 300 = 950$.',
  },

  // =========================================================================
  // CHƯƠNG 5 (HK2): MẢNG 1D/2D & THUẬT TOÁN TÌM KIẾM – SẮP XẾP (11 câu)
  // =========================================================================
  {
    id: 'g11-tin-45',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Tim kiem nhi phan',
    trapTag: 'Quen dieu kien mang phai duoc sap xep truoc',
    title: 'Điều kiện áp dụng thuật toán Tìm kiếm nhị phân',
    question:
      'Điều kiện tiên quyết để có thể áp dụng thuật toán **Tìm kiếm nhị phân (Binary Search)** trên mảng một chiều là gì?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Mảng phải được sắp xếp sẵn theo thứ tự tăng dần hoặc giảm dần.' },
      { key: 'B', content: 'Số lượng phần tử của mảng bắt buộc là lũy thừa của 2.' },
      { key: 'C', content: 'Mọi phần tử trong mảng phải là số nguyên dương.' },
      { key: 'D', content: 'Mảng không cần sắp xếp, chỉ cần các phần tử đôi một khác nhau.' },
    ],
    correctChoice: 'A',
    explanation:
      'Tìm kiếm nhị phân dựa trên việc so sánh với phần tử giữa để loại bỏ một nửa không gian tìm kiếm, nên mảng bắt buộc phải có thứ tự (tăng dần hoặc giảm dần).',
  },
  {
    id: 'g11-tin-46',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Mang 2 chieu',
    trapTag: 'Dao nguoc chi so hang va chi so cot hoac tinh chi so tu 1',
    title: 'Truy xuất phần tử trong mảng hai chiều',
    question:
      'Trong Python, cho mảng hai chiều `A = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]` (chỉ số hàng và cột đánh từ `0`). Giá trị của biểu thức `A[1][2]` là bao nhiêu?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`2`' },
      { key: 'B', content: '`5`' },
      { key: 'C', content: '`6`' },
      { key: 'D', content: '`8`' },
    ],
    correctChoice: 'C',
    explanation:
      'Chỉ số đầu tiên chọn hàng `1` là danh sách `[4, 5, 6]`; chỉ số thứ hai chọn phần tử vị trí `2` của hàng đó là `6`.',
  },
  {
    id: 'g11-tin-47',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Sap xep chon Selection Sort',
    trapTag: 'Nham lan mo ta giua Selection Sort, Insertion Sort va Bubble Sort',
    title: 'Ý tưởng của thuật toán Sắp xếp chọn',
    question:
      'Mô tả nào sau đây đúng với ý tưởng của thuật toán **Sắp xếp chọn (Selection Sort)** tăng dần trên mảng có $n$ phần tử?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Liên tục so sánh và đổi chỗ các cặp phần tử đứng kề nhau nếu chúng nghịch thứ tự.' },
      {
        key: 'B',
        content: 'Ở mỗi bước thứ $i$, tìm phần tử nhỏ nhất trong đoạn chưa sắp xếp từ vị trí $i$ đến cuối mảng rồi hoán đổi nó về vị trí $i$.',
      },
      { key: 'C', content: 'Chia đôi mảng liên tục cho tới khi mỗi mảng con chỉ còn 1 phần tử rồi trộn lại.' },
      { key: 'D', content: 'Lấy phần tử đầu tiên của đoạn chưa sắp xếp chèn vào đúng vị trí trong đoạn đã sắp xếp phía trước.' },
    ],
    correctChoice: 'B',
    explanation:
      'Selection Sort chọn phần tử nhỏ nhất (khi sắp tăng dần) ở phần chưa sắp xếp và đặt về đầu phần đó bằng tối đa một phép hoán đổi ở mỗi bước. Đáp án A là Bubble Sort, D là Insertion Sort.',
  },
  {
    id: 'g11-tin-48',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'So buoc tim kiem nhi phan',
    trapTag: 'Quen cong 1 vao floor(log2(n)) trong truong hop xau nhat',
    title: 'Số bước tối đa của Tìm kiếm nhị phân',
    question:
      'Trên một mảng đã sắp xếp tăng dần gồm $n = 1000$ phần tử, số lần so sánh với phần tử giữa tối đa trong trường hợp xấu nhất của thuật toán Tìm kiếm nhị phân là bao nhiêu?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`9`' },
      { key: 'B', content: '`10`' },
      { key: 'C', content: '`500`' },
      { key: 'D', content: '`1000`' },
    ],
    correctChoice: 'B',
    explanation:
      'Số bước lặp tối đa của Tìm kiếm nhị phân là $\\lfloor \\log_2 n \\rfloor + 1$. Vì $2^9 = 512 < 1000 < 1024 = 2^{10}$ nên $\\lfloor \\log_2 1000 \\rfloor + 1 = 9 + 1 = 10$ bước.',
  },
  {
    id: 'g11-tin-49',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Truy vet Selection Sort',
    trapTag: 'Nham lan trang thai sau 2 buoc voi Bubble Sort hoac Insertion Sort',
    title: 'Trạng thái mảng sau 2 bước Sắp xếp chọn',
    question:
      'Cho mảng `A = [7, 5, 9, 1, 3]`. Khi sắp xếp tăng dần bằng thuật toán **Sắp xếp chọn (Selection Sort)**, sau đúng **2 bước** đầu tiên (đặt xong 2 phần tử nhỏ nhất vào đầu mảng), mảng `A` có trạng thái là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`[1, 3, 5, 7, 9]`' },
      { key: 'B', content: '`[5, 7, 1, 3, 9]`' },
      { key: 'C', content: '`[1, 5, 7, 9, 3]`' },
      { key: 'D', content: '`[1, 3, 9, 7, 5]`' },
    ],
    correctChoice: 'D',
    explanation:
      'Bước 1 ($i=0$): nhỏ nhất trong `[7, 5, 9, 1, 3]` là `1` (vị trí 3), hoán đổi `A[0]` và `A[3]` được `[1, 5, 9, 7, 3]`. Bước 2 ($i=1$): nhỏ nhất trong `[5, 9, 7, 3]` là `3` (vị trí 4), hoán đổi `A[1]` và `A[4]` được `[1, 3, 9, 7, 5]`.',
  },
  {
    id: 'g11-tin-50',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Tinh chat cac thuat toan sap xep va tim kiem',
    trapTag: 'Nham lan hanh vi cua Selection Sort khi mang da sap xep san',
    title: 'Đặc điểm của các thuật toán tìm kiếm và sắp xếp cơ bản',
    question:
      'Xét các phát biểu sau về các thuật toán tìm kiếm và sắp xếp tăng dần trên mảng 1 chiều:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Trong Sắp xếp nổi bọt (Bubble Sort) duyệt từ trái sang phải, sau lượt duyệt đầu tiên, phần tử lớn nhất chắc chắn được đưa về vị trí cuối mảng.',
        isCorrect: true,
        explain: 'Đúng. Phần tử lớn nhất sẽ liên tục bị đẩy sang phải trong mọi phép so sánh cặp kề nhau ở lượt đầu tiên.',
      },
      {
        subId: 'b',
        statement:
          'Nếu mảng đầu vào đã được sắp xếp tăng dần sẵn, Sắp xếp chèn (Insertion Sort) chỉ thực hiện $n - 1$ phép so sánh (độ phức tạp $O(n)$).',
        isCorrect: true,
        explain: 'Đúng. Ở mỗi bước $i$ từ $1$ đến $n-1$, phần tử `A[i]` đã lớn hơn hoặc bằng `A[i-1]` nên vòng lặp chèn dừng ngay sau 1 phép so sánh.',
      },
      {
        subId: 'c',
        statement:
          'Thuật toán Sắp xếp chọn (Selection Sort) tiêu chuẩn sẽ dừng ngay sau lượt đầu tiên nếu mảng ban đầu đã có thứ tự tăng dần.',
        isCorrect: false,
        explain: 'Sai. Selection Sort tiêu chuẩn không có cơ chế phát hiện mảng đã sắp xếp sẵn nên vẫn luôn thực hiện đủ $\\frac{n(n-1)}{2}$ phép so sánh.',
      },
      {
        subId: 'd',
        statement:
          'Tìm kiếm nhị phân vẫn luôn tìm ra đúng vị trí phần tử cần tìm kể cả khi mảng đầu vào đang sắp xếp lộn xộn.',
        isCorrect: false,
        explain: 'Sai. Nếu mảng chưa có thứ tự, bước loại bỏ một nửa mảng có thể loại nhầm đúng nửa đang chứa giá trị cần tìm.',
      },
    ],
    explanation:
      'a) Đúng, b) Đúng, c) Sai (Selection Sort luôn so sánh $O(n^2)$ kể cả mảng đã sắp xếp), d) Sai (Binary Search cần mảng đã sắp xếp).',
  },
  {
    id: 'g11-tin-51',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Truy vet Binary Search',
    trapTag: 'Cap nhat sai left = mid thay vi mid + 1 hoac tinh sai mid',
    title: 'Truy vết dãy phần tử giữa trong Tìm kiếm nhị phân',
    question:
      'Cho mảng tăng dần `A = [2, 5, 8, 12, 16, 23, 38, 56, 72]` (chỉ số từ `0` đến `8`). Áp dụng Tìm kiếm nhị phân với công thức `mid = (left + right) // 2` để tìm giá trị `x = 23`. Dãy các giá trị `A[mid]` được đem ra so sánh theo đúng thứ tự là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`16, 38, 23`' },
      { key: 'B', content: '`16, 23`' },
      { key: 'C', content: '`16, 56, 23`' },
      { key: 'D', content: '`12, 38, 23`' },
    ],
    correctChoice: 'A',
    explanation:
      'Bước 1: `left=0, right=8` $\\Rightarrow$ `mid=4`, `A[4]=16 < 23` $\\Rightarrow$ `left=5`. Bước 2: `left=5, right=8` $\\Rightarrow$ `mid=6`, `A[6]=38 > 23` $\\Rightarrow$ `right=5`. Bước 3: `left=5, right=5` $\\Rightarrow$ `mid=5`, `A[5]=23 == 23` (dừng). Dãy `A[mid]` là `16, 38, 23`.',
  },
  {
    id: 'g11-tin-52',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Xu li mang 2 chieu ma tran',
    trapTag: 'Nham lan hang 1 voi cot 1 trong ma tran',
    title: 'Phân tích dữ liệu trên ma trận vuông 3×3',
    question:
      'Cho mảng hai chiều Python `M = [[2, 4, 1], [5, 3, 6], [7, 8, 9]]` (chỉ số hàng và cột từ `0` đến `2`). Xét các phát biểu sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Tổng các phần tử nằm trên đường chéo chính (`M[i][i]`) bằng `14`.',
        isCorrect: true,
        explain: 'Đúng. Đường chéo chính gồm `M[0][0]=2`, `M[1][1]=3`, `M[2][2]=9`, có tổng $2 + 3 + 9 = 14$.',
      },
      {
        subId: 'b',
        statement: 'Tổng các phần tử nằm trên đường chéo phụ (`M[i][2-i]`) bằng `11`.',
        isCorrect: true,
        explain: 'Đúng. Đường chéo phụ gồm `M[0][2]=1`, `M[1][1]=3`, `M[2][0]=7`, có tổng $1 + 3 + 7 = 11$.',
      },
      {
        subId: 'c',
        statement: 'Phần tử lớn nhất của cột có chỉ số `1` là `6`.',
        isCorrect: false,
        explain: 'Sai. Cột chỉ số `1` gồm `M[0][1]=4`, `M[1][1]=3`, `M[2][1]=8` nên giá trị lớn nhất là `8` (còn `6` thuộc hàng 1, cột 2).',
      },
      {
        subId: 'd',
        statement: 'Toàn bộ ma trận `M` chứa đúng `4` phần tử là số chẵn.',
        isCorrect: true,
        explain: 'Đúng. Các phần tử chẵn trong `M` là `2, 4, 6, 8` (gồm 4 số).',
      },
    ],
    explanation:
      'a) Đúng ($2+3+9=14$), b) Đúng ($1+3+7=11$), c) Sai (max cột 1 là `8`), d) Đúng (`2, 4, 6, 8`).',
  },
  {
    id: 'g11-tin-53',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Dem so phep hoan doi Bubble Sort',
    trapTag: 'Dem nham so phep so sanh thay vi so phep hoan doi',
    title: 'Đếm số phép hoán đổi trong Sắp xếp nổi bọt',
    question:
      'Cho mảng `A = [5, 1, 4, 2, 3]`. Áp dụng thuật toán Sắp xếp nổi bọt (Bubble Sort) tăng dần (so sánh cặp phần tử kề nhau `A[j]` và `A[j+1]`, chỉ hoán đổi khi `A[j] > A[j+1]`). Tổng số lần hoán đổi được thực hiện cho đến khi mảng sắp xếp xong là bao nhiêu?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '6',
    explanation:
      'Lượt 1: đổi `(5,1)`, `(5,4)`, `(5,2)`, `(5,3)` (4 lần) $\\rightarrow$ `[1, 4, 2, 3, 5]`. Lượt 2: đổi `(4,2)`, `(4,3)` (2 lần) $\\rightarrow$ `[1, 2, 3, 4, 5]`. Lượt 3 không còn hoán đổi. Tổng số lần hoán đổi là $4 + 2 = 6$ (bằng đúng số cặp nghịch thế của mảng).',
  },
  {
    id: 'g11-tin-54',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Truy vet chi tiet Insertion Sort',
    trapTag: 'Dem thieu mot lan dich chuyen trong Insertion Sort',
    title: 'Truy vết chi tiết thuật toán Sắp xếp chèn (Insertion Sort)',
    question:
      'Áp dụng thuật toán Sắp xếp chèn (Insertion Sort) tăng dần lên mảng `A = [8, 4, 6, 2, 5]`, lần lượt xét `key = A[i]` với $i = 1, 2, 3, 4$ và dịch sang phải các phần tử lớn hơn `key` ở đoạn đã sắp xếp trước khi chèn `key`. Xét các phát biểu sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Sau bước $i = 2$ (chèn phần tử `6`), trạng thái của mảng là `[4, 6, 8, 2, 5]`.',
        isCorrect: true,
        explain: 'Đúng. Sau $i=1$ mảng là `[4, 8, 6, 2, 5]`; ở $i=2$ dịch `8` sang phải rồi chèn `6` vào vị trí 1 được `[4, 6, 8, 2, 5]`.',
      },
      {
        subId: 'b',
        statement: 'Tại bước $i = 3$ (chèn phần tử `2`), thuật toán thực hiện đúng `3` lần dịch phần tử sang phải.',
        isCorrect: true,
        explain: 'Đúng. Vì `2` nhỏ hơn cả `8`, `6`, `4` nên cả 3 phần tử này đều bị dịch sang phải 1 vị trí, được `[2, 4, 6, 8, 5]`.',
      },
      {
        subId: 'c',
        statement: 'Tổng số lần dịch phần tử sang phải trong toàn bộ quá trình sắp xếp mảng là `6`.',
        isCorrect: false,
        explain: 'Sai. Số lần dịch ở từng bước là: $i=1$ (dịch `8`: 1), $i=2$ (dịch `8`: 1), $i=3$ (dịch `8,6,4`: 3), $i=4$ (dịch `8,6`: 2). Tổng cộng là $1 + 1 + 3 + 2 = 7$ lần.',
      },
      {
        subId: 'd',
        statement: 'Ở bước cuối cùng ($i = 4$), phần tử `5` được chèn vào chỉ số `2` (tính từ `0`).',
        isCorrect: true,
        explain: 'Đúng. Mảng cuối cùng là `[2, 4, 5, 6, 8]`, phần tử `5` nằm ở vị trí `A[2]`.',
      },
    ],
    explanation:
      'Các trạng thái qua từng bước: `[4,8,6,2,5]` (1 dịch) $\\rightarrow$ `[4,6,8,2,5]` (1 dịch) $\\rightarrow$ `[2,4,6,8,5]` (3 dịch) $\\rightarrow$ `[2,4,5,6,8]` (2 dịch). Tổng 7 lần dịch, nên a) Đúng, b) Đúng, c) Sai, d) Đúng.',
  },
  {
    id: 'g11-tin-55',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Dem so buoc Binary Search khi khong tim thay',
    trapTag: 'Dung vong lap som khi left == right thay vi left <= right',
    title: 'Đếm số bước Tìm kiếm nhị phân khi không tồn tại khóa',
    question:
      'Cho mảng tăng dần 15 phần tử `A = [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42, 45]` (chỉ số từ `0` đến `14`). Thực hiện Tìm kiếm nhị phân với điều kiện lặp `while left <= right:` và `mid = (left + right) // 2` để tìm giá trị `x = 20`. Hỏi có bao nhiêu lần tính `mid` và so sánh `A[mid]` với `20` trước khi thuật toán kết luận không tìm thấy?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '4',
    explanation:
      'Bước 1: `[0..14]`, `mid=7`, `A[7]=24 > 20` $\\Rightarrow$ `right=6`. Bước 2: `[0..6]`, `mid=3`, `A[3]=12 < 20` $\\Rightarrow$ `left=4`. Bước 3: `[4..6]`, `mid=5`, `A[5]=18 < 20` $\\Rightarrow$ `left=6`. Bước 4: `[6..6]`, `mid=6`, `A[6]=21 > 20` $\\Rightarrow$ `right=5`. Lúc này `left=6 > right=5`, vòng lặp dừng. Tổng cộng `4` bước.',
  },

  // =========================================================================
  // CHƯƠNG 6 (HK2): ĐỘ PHỨC TẠP BIG-O & THIẾT KẾ CHƯƠNG TRÌNH MÔ ĐUN (9 câu)
  // =========================================================================
  {
    id: 'g11-tin-56',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 6,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Khainiem Big-O',
    trapTag: 'Nham Big-O la thoi gian chay chinh xac tinh bang giay',
    title: 'Ý nghĩa kí hiệu Big-O trong đánh giá thuật toán',
    question:
      'Trong khoa học máy tính, kí hiệu tiệm cận **Big-O** (ví dụ $O(n)$, $O(n^2)$) được sử dụng để mô tả điều gì?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Số dòng lệnh tối đa được phép viết trong một tệp mã nguồn.' },
      { key: 'B', content: 'Thời gian chạy chính xác tính bằng mili-giây trên một CPU cụ thể.' },
      {
        key: 'C',
        content: 'Bậc tăng trưởng (cận trên tiệm cận) của số phép toán cơ bản hoặc bộ nhớ theo kích thước đầu vào $n$ khi $n$ đủ lớn.',
      },
      { key: 'D', content: 'Dung lượng tệp thực thi sau khi biên dịch chương trình.' },
    ],
    correctChoice: 'C',
    explanation:
      'Kí hiệu Big-O đánh giá tốc độ tăng của chi phí thuật toán theo kích thước đầu vào $n$ một cách độc lập với phần cứng hay ngôn ngữ lập trình, bằng cách bỏ qua hằng số nhân và các số hạng bậc thấp.',
  },
  {
    id: 'g11-tin-57',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 6,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Thiet ke chuong trinh mo dun',
    trapTag: 'Nham Top-Down voi viet toan bo code trong mot ham duy nhat',
    title: 'Phương pháp thiết kế từ trên xuống (Top-Down)',
    question:
      'Nội dung cốt lõi của phương pháp thiết kế chương trình theo hướng **từ trên xuống (Top-Down) / làm mịn dần** là gì?',
    defaultPoints: 0.25,
    choices: [
      {
        key: 'A',
        content: 'Phân rã bài toán lớn thành các bài toán con nhỏ hơn, độc lập hơn, tiếp tục chia nhỏ cho đến khi dễ dàng cài đặt thành các mô đun/hàm rồi ghép nối lại.',
      },
      { key: 'B', content: 'Viết toàn bộ mã nguồn vào một đoạn lệnh liên tục không sử dụng hàm con để tránh gọi hàm.' },
      { key: 'C', content: 'Cài đặt giao diện đồ họa hoàn chỉnh trước khi phân tích yêu cầu bài toán.' },
      { key: 'D', content: 'Chỉ kiểm thử chương trình sau khi đã phát hành cho người dùng cuối.' },
    ],
    correctChoice: 'A',
    explanation:
      'Thiết kế Top-Down (làm mịn dần) chia một bài toán phức tạp thành các mô đun con rõ ràng, dễ hiểu, dễ phân công phát triển, dễ kiểm thử và tái sử dụng.',
  },
  {
    id: 'g11-tin-58',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 6,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'So sanh bac do phuc tap Big-O',
    trapTag: 'Xep sai vi tri giua O(n log n) va O(n^2) hoac O(log n) va O(n)',
    title: 'Thứ tự tăng dần của các lớp độ phức tạp Big-O',
    question:
      'Thứ tự nào sau đây sắp xếp các lớp độ phức tạp thời gian theo chiều **tốc độ tăng dần** (từ hiệu quả nhất đến chậm nhất khi $n$ rất lớn)?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$O(1) < O(n) < O(\\log n) < O(n\\log n) < O(n^2)$' },
      { key: 'B', content: '$O(1) < O(\\log n) < O(n) < O(n\\log n) < O(n^2)$' },
      { key: 'C', content: '$O(\\log n) < O(1) < O(n) < O(n^2) < O(n\\log n)$' },
      { key: 'D', content: '$O(1) < O(\\log n) < O(n\\log n) < O(n) < O(n^2)$' },
    ],
    correctChoice: 'B',
    explanation:
      'Khi $n$ đủ lớn, ta luôn có thứ tự tăng trưởng: hằng số $O(1)$ < lôgarit $O(\\log n)$ < tuyến tính $O(n)$ < tuyến tính-lôgarit $O(n\\log n)$ < bậc hai $O(n^2)$ < hàm mũ $O(2^n)$.',
  },
  {
    id: 'g11-tin-59',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 6,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Thiet ke mo dun va kiem thu bien',
    trapTag: 'Cho rang 1 bo test dung la du va lam dung bien toan cuc',
    title: 'Thiết kế mô đun và chiến lược kiểm thử chương trình',
    question:
      'Xét các phát biểu sau về thiết kế chương trình mô đun và kiểm thử phần mềm:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Tổ chức chương trình thành các hàm/mô đun có nhiệm vụ rõ ràng giúp mã nguồn dễ đọc, dễ bảo trì và có thể tái sử dụng ở nhiều nơi.',
        isCorrect: true,
        explain: 'Đúng. Đây là những lợi ích cốt lõi của lập trình mô đun hóa.',
      },
      {
        subId: 'b',
        statement:
          'Nếu một hàm xử lí mảng chạy đúng với một bộ dữ liệu ngẫu nhiên thông thường thì có thể khẳng định chắc chắn hàm không còn bất kì lỗi logic nào.',
        isCorrect: false,
        explain: 'Sai. Chương trình vẫn có thể lỗi ở các ca đặc biệt/ca biên như mảng rỗng, mảng 1 phần tử, dữ liệu âm hoặc phần tử nằm ở đầu/cuối mảng.',
      },
      {
        subId: 'c',
        statement:
          'Lạm dụng biến toàn cục để truyền dữ liệu giữa các hàm thay vì dùng tham số và giá trị trả về sẽ làm tăng sự phụ thuộc chéo và khó gỡ lỗi.',
        isCorrect: true,
        explain: 'Đúng. Biến toàn cục có thể bị thay đổi bất ngờ ở nhiều vị trí khác nhau, làm mất tính độc lập của mô đun.',
      },
      {
        subId: 'd',
        statement:
          'Kiểm thử biên (Boundary Testing) tập trung thiết kế bộ test tại các ngưỡng ranh giới của miền giá trị đầu vào để phát hiện lỗi lệch 1 (off-by-one) như `<` thay vì `<=`.',
        isCorrect: true,
        explain: 'Đúng. Lỗi lập trình xảy ra rất phổ biến tại các điểm biên của vòng lặp và điều kiện rẽ nhánh.',
      },
    ],
    explanation:
      'a) Đúng, b) Sai (cần kiểm thử đầy đủ cả ca biên và ca đặc biệt), c) Đúng, d) Đúng.',
  },
  {
    id: 'g11-tin-60',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Danh gia Big-O vong lap nhan doi',
    trapTag: 'Thay dieu kien i <= n nen ngo nhan la O(n)',
    title: 'Độ phức tạp của vòng lặp nhân đôi biến điều khiển',
    question:
      'Xét đoạn chương trình Python sau (với số nguyên dương $n \\ge 1$):\n```python\ni = 1\ns = 0\nwhile i <= n:\n    s += i\n    i *= 2\n```\nĐộ phức tạp thời gian theo $n$ của đoạn chương trình trên là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$O(1)$' },
      { key: 'B', content: '$O(\\log n)$' },
      { key: 'C', content: '$O(n)$' },
      { key: 'D', content: '$O(n\\log n)$' },
    ],
    correctChoice: 'B',
    explanation:
      'Sau mỗi vòng lặp, `i` tăng gấp đôi: $1, 2, 4, 8, \\dots, 2^k \\le n \\Rightarrow k \\le \\log_2 n$. Do đó vòng lặp thực hiện $\\lfloor \\log_2 n \\rfloor + 1$ lần, tức độ phức tạp là $O(\\log n)$.',
  },
  {
    id: 'g11-tin-61',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Danh gia Big-O vong lap noi tiep va long nhau',
    trapTag: 'Nham hai vong lap noi tiep thanh O(n^2)',
    title: 'Đánh giá độ phức tạp Big-O của bốn đoạn chương trình',
    question:
      'Xét 4 đoạn mã xử lí mảng `A` có $n$ phần tử ($n \\ge 1$):\n- Đoạn (1): Hai vòng lặp `for` nối tiếp nhau, mỗi vòng chạy từ `0` đến `n - 1` thực hiện 1 phép toán $O(1)$.\n- Đoạn (2): `for i in range(n): for j in range(i, n): s += 1`\n- Đoạn (3): Vòng lặp ngoài chạy `n` lần; bên trong là vòng lặp `k = 1; while k < n: k *= 2`.\n- Đoạn (4): Tính `x = A[0] + A[n - 1]`.\nXét các nhận định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Đoạn (1) có độ phức tạp thời gian là $O(n^2)$ vì chứa hai vòng lặp `for` đến $n$.',
        isCorrect: false,
        explain: 'Sai. Hai vòng lặp nằm nối tiếp (không lồng nhau) có tổng số bước là $n + n = 2n$, nên độ phức tạp là $O(n)$.',
      },
      {
        subId: 'b',
        statement: 'Đoạn (2) thực hiện $\\frac{n(n+1)}{2}$ phép cộng nên có độ phức tạp thời gian là $O(n^2)$.',
        isCorrect: true,
        explain: 'Đúng. Tổng số lần lặp là $n + (n-1) + \\dots + 1 = \\frac{n(n+1)}{2} = O(n^2)$.',
      },
      {
        subId: 'c',
        statement: 'Đoạn (3) có độ phức tạp thời gian là $O(n\\log n)$.',
        isCorrect: true,
        explain: 'Đúng. Vòng ngoài chạy $n$ lần, mỗi lần chạy vòng trong nhân đôi `k` mất $O(\\log n)$ bước, tổng cộng là $O(n\\log n)$.',
      },
      {
        subId: 'd',
        statement: 'Đoạn (4) có độ phức tạp thời gian là $O(1)$.',
        isCorrect: true,
        explain: 'Đúng. Truy cập phần tử mảng theo chỉ số và cộng hai số chỉ tốn số phép toán hằng số, không phụ thuộc vào $n$.',
      },
    ],
    explanation:
      'a) Sai (quy tắc cộng cho $O(n) + O(n) = O(n)$), b) Đúng, c) Đúng (quy tắc nhân cho $O(n \\log n)$), d) Đúng.',
  },
  {
    id: 'g11-tin-62',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Big-O vong lap can bac hai long nhau',
    trapTag: 'Danh gia nham thanh O(n^2) hoac O(n log n)',
    title: 'Độ phức tạp của vòng lặp lồng điều kiện căn bậc hai',
    question:
      'Xét đoạn mã Python đếm cặp ước nhỏ hơn hoặc bằng căn bậc hai của từng số từ $1$ đến $n$:\n```python\ncount = 0\nfor x in range(1, n + 1):\n    d = 1\n    while d * d <= x:\n        if x % d == 0:\n            count += 1\n        d += 1\n```\nĐộ phức tạp thời gian chặt nhất (theo $n$) của đoạn chương trình trên là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$O(n)$' },
      { key: 'B', content: '$O(n\\log n)$' },
      { key: 'C', content: '$O(n\\sqrt{n})$' },
      { key: 'D', content: '$O(n^2)$' },
    ],
    correctChoice: 'C',
    explanation:
      'Với mỗi giá trị $x \\in [1, n]$, vòng lặp `while d * d <= x` thực hiện đúng $\\lfloor \\sqrt{x} \\rfloor$ lần lặp. Tổng số bước là $\\sum_{x=1}^{n} \\lfloor \\sqrt{x} \\rfloor \\approx \\frac{2}{3} n\\sqrt{n}$, do đó độ phức tạp thời gian là $O(n\\sqrt{n})$.',
  },
  {
    id: 'g11-tin-63',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Dem so phep toan vong lap long nhau',
    trapTag: 'Tinh nham range(1, 7) bao gom ca so 7 thay vi 1..6',
    title: 'Tính chính xác số lần thực hiện lệnh trong vòng lặp lồng nhau',
    question:
      'Cho đoạn chương trình Python sau:\n```python\ns = 0\nfor i in range(1, 7):\n    for j in range(i, 7):\n        s += 1\n```\nSau khi đoạn chương trình kết thúc, giá trị của biến `s` bằng bao nhiêu?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '21',
    explanation:
      'Hàm `range(1, 7)` sinh các số nguyên từ `1` đến `6`. Với mỗi `i`, `j` chạy từ `i` đến `6` gồm $7 - i$ giá trị. Do đó `s` bằng $6 + 5 + 4 + 3 + 2 + 1 = \\frac{6 \\times 7}{2} = 21$.',
  },
  {
    id: 'g11-tin-64',
    subject: 'tin-hoc',
    grade: 11,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Uoc luong thoi gian chay theo Big-O',
    trapTag: 'Nhan tuyen tinh voi 5 thay vi binh phuong 5^2 = 25',
    title: 'Ước lượng thời gian chạy thực tế của thuật toán bậc hai',
    question:
      'Một thuật toán sắp xếp có thời gian chạy tỉ lệ thuận chính xác với $n^2$. Khi chạy trên mảng kích thước $n_1 = 2\\,000$ phần tử, chương trình mất $15\\text{ ms}$. Nếu chạy cùng chương trình đó trên mảng kích thước $n_2 = 10\\,000$ phần tử, thời gian chạy dự kiến là bao nhiêu mili-giây (ms)?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '375',
    explanation:
      'Khi kích thước dữ liệu tăng $\\frac{n_2}{n_1} = \\frac{10\\,000}{2\\,000} = 5$ lần, do thời gian chạy tỉ lệ thuận với $n^2$ nên thời gian tăng lên $5^2 = 25$ lần. Thời gian mới là $15 \\times 25 = 375\\text{ ms}$.',
  },
];
