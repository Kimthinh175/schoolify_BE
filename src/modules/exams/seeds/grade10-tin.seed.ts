import { BloomLevel, QuestionFormat } from '@prisma/client';
import { ExamBankSeedItem } from './grade-seed.types';

export const GRADE10_TIN_SEED_ITEMS: ExamBankSeedItem[] = [
  // ============================================================================
  // CHƯƠNG 1: MÁY TÍNH VÀ XÃ HỘI TRI THỨC (12 câu: g10-tin-01 .. g10-tin-12)
  // ============================================================================
  {
    id: 'g10-tin-01',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'thong-tin-va-du-lieu',
    trapTag: 'nham-thong-tin-va-du-lieu',
    title: 'Phân biệt thông tin và dữ liệu',
    question:
      'Trong Tin học, phát biểu nào sau đây mô tả **đúng** mối quan hệ giữa *dữ liệu* và *thông tin*?',
    defaultPoints: 0.25,
    choices: [
      {
        key: 'A',
        content:
          'Dữ liệu là thông tin đã được đưa vào máy tính dưới dạng số hóa để lưu trữ và xử lý, còn thông tin là ý nghĩa mà con người rút ra được.',
      },
      {
        key: 'B',
        content:
          'Thông tin và dữ liệu là hai khái niệm hoàn toàn đồng nhất, không thể tồn tại độc lập.',
      },
      {
        key: 'C',
        content:
          'Dữ liệu chỉ bao gồm các con số, còn văn bản và hình ảnh được gọi là thông tin.',
      },
      {
        key: 'D',
        content:
          'Thông tin luôn tồn tại dưới dạng dãy bit `0` và `1` trong bộ nhớ máy tính, còn dữ liệu là lời giải thích của con người.',
      },
    ],
    correctChoice: 'A',
    explanation:
      'Dữ liệu là các ký hiệu, văn bản, số, âm thanh, hình ảnh được mã hóa để máy tính lưu trữ và xử lý. Khi con người diễn giải dữ liệu trong ngữ cảnh cụ thể để thu được hiểu biết, ta nhận được thông tin.',
  },
  {
    id: 'g10-tin-02',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'don-vi-do-luong-du-lieu',
    trapTag: 'nham-1000-va-1024',
    title: 'Quy đổi đơn vị lưu trữ dữ liệu',
    question:
      'Theo quy ước hệ nhị phân sử dụng trong chương trình Tin học 10 (`1 Byte = 8 bit`, bội số `2^{10}`), `1 MB` bằng bao nhiêu `KB`?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`1000 KB`' },
      { key: 'B', content: '`1024 KB`' },
      { key: 'C', content: '`512 KB`' },
      { key: 'D', content: '`2048 KB`' },
    ],
    correctChoice: 'B',
    explanation:
      'Trong hệ nhị phân dùng cho bộ nhớ máy tính, mỗi đơn vị kế tiếp gấp $2^{10} = 1024$ lần đơn vị liền trước: `1 KB = 1024 Byte`, `1 MB = 1024 KB`, `1 GB = 1024 MB`.',
  },
  {
    id: 'g10-tin-03',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'ma-hoa-ky-tu',
    trapTag: 'nham-ascii-va-unicode',
    title: 'Bảng mã ký tự hỗ trợ tiếng Việt',
    question:
      'Bảng mã ký tự nào sau đây được thiết kế nhằm biểu diễn thống nhất hầu hết các hệ chữ viết trên thế giới, bao gồm tiếng Việt có dấu?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'ASCII chuẩn 7 bit' },
      { key: 'B', content: 'Mã nhị phân BCD' },
      { key: 'C', content: 'Unicode (phổ biến với chuẩn mã hóa UTF-8)' },
      { key: 'D', content: 'Mã Morse' },
    ],
    correctChoice: 'C',
    explanation:
      'ASCII chuẩn 7 bit chỉ biểu diễn được 128 ký tự (chủ yếu tiếng Anh), không đủ cho tiếng Việt có dấu. Unicode cung cấp không gian mã chung toàn cầu cho đa ngôn ngữ, trong đó UTF-8 là cách mã hóa phổ biến nhất.',
  },
  {
    id: 'g10-tin-04',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'chuyen-doi-he-nhi-phan',
    trapTag: 'viet-nguoc-thu-tu-so-du',
    title: 'Đổi số thập phân sang nhị phân',
    question:
      'Biểu diễn nhị phân (cơ số 2) của số nguyên dương $45_{10}$ là dãy bit nào sau đây?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`101011_2`' },
      { key: 'B', content: '`110101_2`' },
      { key: 'C', content: '`101100_2`' },
      { key: 'D', content: '`101101_2`' },
    ],
    correctChoice: 'D',
    explanation:
      'Phân tích theo lũy thừa của 2: $45 = 32 + 8 + 4 + 1 = 1\\cdot 2^5 + 0\\cdot 2^4 + 1\\cdot 2^3 + 1\\cdot 2^2 + 0\\cdot 2^1 + 1\\cdot 2^0 = 101101_2$.',
  },
  {
    id: 'g10-tin-05',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'phep-toan-logic',
    trapTag: 'sai-thu-tu-uu-tien-not-and-or',
    title: 'Tính giá trị biểu thức lôgic',
    question:
      'Cho các biến lôgic `p = 1` (Đúng), `q = 0` (Sai), `r = 1` (Đúng). Giá trị của biểu thức `(p AND q) OR ((NOT q) AND r)` là bao nhiêu?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`1` (Đúng)' },
      { key: 'B', content: '`0` (Sai)' },
      { key: 'C', content: 'Không xác định vì thiếu phép `XOR`' },
      { key: 'D', content: '`2`' },
    ],
    correctChoice: 'A',
    explanation:
      'Ta có `p AND q = 1 AND 0 = 0`; `NOT q = NOT 0 = 1`; `(NOT q) AND r = 1 AND 1 = 1`. Do đó `0 OR 1 = 1` (Đúng).',
  },
  {
    id: 'g10-tin-06',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'bieu-dien-nhi-phan-va-don-vi',
    trapTag: 'nham-so-gia-tri-bieu-dien-n-bit',
    title: 'Đánh giá biểu diễn nhị phân và dung lượng',
    question:
      'Xét việc biểu diễn dữ liệu trong máy tính theo hệ nhị phân (quy ước `1 Byte = 8 bit`, `1 KB = 1024 Byte`). Đánh giá tính Đúng/Sai của các phát biểu sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Số nhị phân `11010_2` có giá trị trong hệ thập phân là `26`.',
        isCorrect: true,
        explain:
          'Đúng: $11010_2 = 16 + 8 + 0 + 2 + 0 = 26_{10}$.',
      },
      {
        subId: 'b',
        statement:
          'Với `4 bit`, máy tính biểu diễn được tối đa `15` số nguyên không âm khác nhau.',
        isCorrect: false,
        explain:
          'Sai: `4 bit` tạo ra $2^4 = 16$ tổ hợp khác nhau, biểu diễn được `16` số nguyên không âm từ `0` đến `15`.',
      },
      {
        subId: 'c',
        statement: 'Dung lượng `2 KB` tương đương chính xác `16384 bit`.',
        isCorrect: true,
        explain:
          'Đúng: $2\\text{ KB} = 2 \\times 1024\\text{ Byte} = 2048\\text{ Byte} = 2048 \\times 8 = 16384\\text{ bit}$.',
      },
      {
        subId: 'd',
        statement:
          'Mọi số nguyên lẻ khi chuyển sang hệ nhị phân đều có chữ số tận cùng bên phải bằng `0`.',
        isCorrect: false,
        explain:
          'Sai: Bit tận cùng bên phải có trọng số $2^0 = 1$, nên số nguyên lẻ luôn có bit tận cùng bằng `1`, số chẵn mới có bit tận cùng bằng `0`.',
      },
    ],
    explanation:
      'Ôn tập quy tắc chuyển nhị phân sang thập phân, số lượng trạng thái $2^n$ của $n$ bit, đổi đơn vị KB sang bit và dấu hiệu nhận biết chẵn/lẻ ở bit thấp nhất.',
  },
  {
    id: 'g10-tin-07',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'phep-cong-nhi-phan',
    trapTag: 'quen-so-nho-khi-cong-nhi-phan',
    title: 'Thực hiện phép cộng hai số nhị phân',
    question:
      'Kết quả của phép cộng hai số nhị phân không dấu `101101_2 + 11011_2` là số nhị phân nào sau đây?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`1000100_2`' },
      { key: 'B', content: '`1101000_2`' },
      { key: 'C', content: '`1010000_2`' },
      { key: 'D', content: '`1001000_2`' },
    ],
    correctChoice: 'D',
    explanation:
      'Đổi kiểm chứng: $101101_2 = 45$ và $11011_2 = 27$. Tổng $45 + 27 = 72 = 64 + 8 = 1001000_2$. Cộng trực tiếp từng cột từ phải sang trái có nhớ 1 đều cho `1001000_2`.',
  },
  {
    id: 'g10-tin-08',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'bang-chan-tri-logic',
    trapTag: 'nham-xor-va-or',
    title: 'Phân tích bảng chân trị biểu thức XOR',
    question:
      'Cho biểu thức lôgic `F(A, B, C) = (A XOR B) AND (NOT C)`, trong đó `A XOR B = 1` khi và chỉ khi `A != B`. Xét 8 tổ hợp giá trị nhị phân của `(A, B, C)` và đánh giá các khẳng định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Khi `A = 1, B = 0, C = 0`, giá trị của `F` bằng `1`.',
        isCorrect: true,
        explain:
          'Đúng: `(1 XOR 0) AND (NOT 0) = 1 AND 1 = 1`.',
      },
      {
        subId: 'b',
        statement: 'Khi `A = 1, B = 1, C = 0`, giá trị của `F` bằng `1`.',
        isCorrect: false,
        explain:
          'Sai: `1 XOR 1 = 0`, nên `0 AND 1 = 0`.',
      },
      {
        subId: 'c',
        statement:
          'Trong 8 tổ hợp của `(A, B, C)`, có đúng `2` tổ hợp làm cho `F = 1`.',
        isCorrect: true,
        explain:
          'Đúng: Để `F = 1` cần đồng thời `C = 0` và `A != B`, suy ra chỉ có 2 tổ hợp là `(0, 1, 0)` và `(1, 0, 0)`.',
      },
      {
        subId: 'd',
        statement:
          'Nếu thay phép `XOR` bằng phép `OR`, số tổ hợp làm cho `F = 1` tăng lên thành `4`.',
        isCorrect: false,
        explain:
          'Sai: Khi dùng `OR`, cần `C = 0` và `A OR B = 1`, gồm 3 tổ hợp `(0, 1, 0)`, `(1, 0, 0)` và `(1, 1, 0)` — không phải 4.',
      },
    ],
    explanation:
      'Phép `XOR` chỉ đúng khi hai toán hạng khác nhau, còn `OR` đúng khi có ít nhất một toán hạng bằng 1. Kết hợp điều kiện `NOT C` đòi hỏi `C = 0`.',
  },
  {
    id: 'g10-tin-09',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'dung-luong-du-lieu-am-thanh',
    trapTag: 'quen-chia-8-doi-bit-sang-byte',
    title: 'Tính dung lượng tệp âm thanh số không nén',
    question:
      'Một tệp ghi âm đơn kênh (mono) không nén có tần số lấy mẫu `8000` mẫu/giây, độ sâu lấy mẫu `16 bit`/mẫu và thời lượng `64` giây. Bỏ qua phần tiêu đề tệp, dung lượng tệp âm thanh này là bao nhiêu **KB** (quy ước `1 Byte = 8 bit`, `1 KB = 1024 Byte`)?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '1000',
    explanation:
      'Mỗi mẫu chiếm $16\\text{ bit} = 2\\text{ Byte}$. Tổng số Byte $= 8000 \\times 2 \\times 64 = 1024000\\text{ Byte}$. Đổi sang KB: $1024000 / 1024 = 1000\\text{ KB}$.',
  },
  {
    id: 'g10-tin-10',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'phep-toan-bit-mask',
    trapTag: 'sai-bit-khi-ket-hop-xor-and',
    title: 'Xử lý mặt nạ bit với XOR và AND',
    question:
      'Cho hai số nhị phân 8 bit không dấu `X = 11010110_2` và `M = 00111100_2`. Thực hiện phép toán theo từng bit `Y = (X XOR M) AND 11110000_2`. Giá trị **thập phân** của `Y` là bao nhiêu?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`192`' },
      { key: 'B', content: '`208`' },
      { key: 'C', content: '`224`' },
      { key: 'D', content: '`234`' },
    ],
    correctChoice: 'C',
    explanation:
      'Ta tính `X XOR M`: `11010110 XOR 00111100 = 11101010_2`. Tiếp theo `11101010 AND 11110000 = 11100000_2`. Đổi sang thập phân: $128 + 64 + 32 = 224$.',
  },
  {
    id: 'g10-tin-11',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'tinh-so-luong-anh-the-nho',
    trapTag: 'lam-tron-len-thay-vi-lam-tron-xuong',
    title: 'Tính số ảnh tối đa lưu trên thẻ nhớ',
    question:
      'Một thẻ nhớ có dung lượng trống chính xác `16 MB` (quy ước `1 MB = 1024 KB`, `1 KB = 1024 Byte`). Ta lưu các ảnh bitmap không nén kích thước `512 x 256` điểm ảnh, độ sâu màu `24 bit`/điểm ảnh (bỏ qua phần siêu dữ liệu tiêu đề). Thẻ nhớ lưu được tối đa bao nhiêu ảnh nguyên vẹn?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '42',
    explanation:
      'Dung lượng 1 ảnh: $512 \\times 256 \\times (24 / 8) = 393216\\text{ Byte} = 384\\text{ KB}$. Dung lượng thẻ nhớ: $16 \\times 1024 = 16384\\text{ KB}$. Số ảnh nguyên vẹn tối đa là $\\lfloor 16384 / 384 \\rfloor = \\lfloor 42.666\\dots \\rfloor = 42$.',
  },
  {
    id: 'g10-tin-12',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'dem-so-nhi-phan-theo-bit-1',
    trapTag: 'nham-so-bit-cua-64',
    title: 'Đếm số nguyên dương theo số lượng bit 1',
    question:
      'Có bao nhiêu số nguyên dương `n` nhỏ hơn `64` sao cho biểu diễn nhị phân của `n` chứa **đúng 3 chữ số `1`**?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '20',
    explanation:
      'Vì $0 < n < 64 = 2^6$, mọi số `n` đều biểu diễn được trong khung `6 bit` (từ `000001_2` đến `111111_2`). Để có đúng 3 chữ số `1`, ta chọn 3 vị trí trong 6 vị trí để đặt bit `1`: $C_6^3 = \\frac{6 \\times 5 \\times 4}{3 \\times 2 \\times 1} = 20$ số.',
  },

  // ============================================================================
  // CHƯƠNG 2: MẠNG MÁY TÍNH VÀ INTERNET (9 câu: g10-tin-13 .. g10-tin-21)
  // ============================================================================
  {
    id: 'g10-tin-13',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 2,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'phan-loai-mang-lan-wan',
    trapTag: 'nham-lan-va-wan',
    title: 'Phân biệt mạng cục bộ LAN và mạng diện rộng WAN',
    question:
      'Hệ thống mạng kết nối các máy tính, máy in và thiết bị trong phạm vi địa lý nhỏ như một phòng thực hành Tin học hoặc một tòa nhà trường học thuộc loại mạng nào?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Mạng cục bộ (LAN)' },
      { key: 'B', content: 'Mạng diện rộng (WAN)' },
      { key: 'C', content: 'Mạng liên lục địa' },
      { key: 'D', content: 'Mạng vệ tinh toàn cầu' },
    ],
    correctChoice: 'A',
    explanation:
      'LAN (Local Area Network) là mạng cục bộ hoạt động trong phạm vi địa lý hẹp như gia đình, văn phòng, trường học; còn WAN (Wide Area Network) kết nối trên phạm vi rộng lớn (liên tỉnh, quốc gia, toàn cầu).',
  },
  {
    id: 'g10-tin-14',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 2,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'phan-mem-doc-hai-malware',
    trapTag: 'nham-ransomware-va-spyware',
    title: 'Nhận diện phần mềm tống tiền Ransomware',
    question:
      'Loại phần mềm độc hại nào có đặc điểm mã hóa toàn bộ dữ liệu quan trọng trên máy tính nạn nhân rồi hiển thị thông báo đòi tiền chuộc để cung cấp khóa giải mã?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Adware (phần mềm quảng cáo)' },
      { key: 'B', content: 'Ransomware (phần mềm tống tiền)' },
      { key: 'C', content: 'Keylogger (trình ghi phím)' },
      { key: 'D', content: 'Firewall (tường lửa)' },
    ],
    correctChoice: 'B',
    explanation:
      'Ransomware xâm nhập máy tính, mã hóa tệp dữ liệu khiến người dùng không mở được và yêu cầu trả tiền chuộc. Sao lưu dữ liệu định kỳ (backup ngoại tuyến) là biện pháp phòng chống hiệu quả nhất.',
  },
  {
    id: 'g10-tin-15',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 2,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'dien-toan-dam-may',
    trapTag: 'nham-saas-paas-iaas',
    title: 'Nhận diện mô hình dịch vụ đám mây SaaS',
    question:
      'Một nhóm học sinh sử dụng ứng dụng soạn thảo văn bản trực tuyến trên trình duyệt web (như Google Docs hoặc Microsoft 365 Online) để cùng viết báo cáo mà không cần cài đặt phần mềm hay quản trị máy chủ. Đây là ví dụ của mô hình dịch vụ điện toán đám mây nào?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'IaaS (Hạ tầng như một dịch vụ)' },
      { key: 'B', content: 'PaaS (Nền tảng như một dịch vụ)' },
      { key: 'C', content: 'SaaS (Phần mềm như một dịch vụ)' },
      { key: 'D', content: 'LAN ảo (VLAN)' },
    ],
    correctChoice: 'C',
    explanation:
      'SaaS (Software as a Service) cung cấp phần mềm ứng dụng hoàn chỉnh qua Internet để người dùng cuối sử dụng trực tiếp trên trình duyệt mà không phải lo cài đặt hay vận hành hạ tầng.',
  },
  {
    id: 'g10-tin-16',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 2,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'iot-va-cloud',
    trapTag: 'hieu-nham-an-toan-dam-may',
    title: 'Đánh giá nhận định về IoT và Điện toán đám mây',
    question:
      'Xét các phát biểu về Internet vạn vật (IoT) và Điện toán đám mây (Cloud Computing):',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Hệ thống tưới cây tự động đo độ ẩm đất bằng cảm biến và cho phép nông dân điều khiển từ xa qua ứng dụng điện thoại là một ứng dụng của IoT.',
        isCorrect: true,
        explain:
          'Đúng: Thiết bị gắn cảm biến, kết nối mạng để thu thập dữ liệu và điều khiển tự động/từ xa là đặc trưng cốt lõi của IoT.',
      },
      {
        subId: 'b',
        statement:
          'Các thiết bị IoT chỉ có thể hoạt động khi nối dây cáp mạng trực tiếp, không thể dùng Wi-Fi hay mạng di động.',
        isCorrect: false,
        explain:
          'Sai: Phần lớn thiết bị IoT kết nối không dây qua Wi-Fi, Bluetooth, Zigbee, LoRa hoặc mạng di động 4G/5G.',
      },
      {
        subId: 'c',
        statement:
          'Lưu trữ tài liệu trên dịch vụ đám mây giúp người dùng đồng bộ và truy cập tệp từ nhiều thiết bị khác nhau có kết nối Internet.',
        isCorrect: true,
        explain:
          'Đúng: Tính sẵn sàng mọi lúc, mọi nơi trên đa thiết bị là ưu điểm nổi bật của lưu trữ đám mây.',
      },
      {
        subId: 'd',
        statement:
          'Dữ liệu lưu trên đám mây luôn tuyệt đối an toàn ngay cả khi người dùng đặt mật khẩu yếu và bật chia sẻ công khai quyền chỉnh sửa.',
        isCorrect: false,
        explain:
          'Sai: Bảo mật đám mây theo mô hình trách nhiệm chung; mật khẩu yếu hoặc cấu hình chia sẻ sai vẫn làm lộ hoặc mất dữ liệu.',
      },
    ],
    explanation:
      'IoT kết hợp cảm biến với kết nối mạng đa dạng; điện toán đám mây linh hoạt nhưng vẫn yêu cầu người dùng quản lý mật khẩu, xác thực hai yếu tố và phân quyền chặt chẽ.',
  },
  {
    id: 'g10-tin-17',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 2,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'bang-thong-va-thoi-gian-tai',
    trapTag: 'nham-mbps-va-mbs',
    title: 'Tính thời gian tải tệp theo băng thông mạng',
    question:
      'Một đường truyền Internet đạt tốc độ tải xuống ổn định `40 Mbps` (`1 Mbps = 10^6 bit/s`). Bỏ qua tiêu đề gói tin, thời gian tối thiểu để tải xuống một tệp cài đặt dung lượng `100 MB` (quy ước hệ thập phân `1 MB = 10^6 Byte`, `1 Byte = 8 bit`) là bao nhiêu?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`2.5` giây' },
      { key: 'B', content: '`10` giây' },
      { key: 'C', content: '`20` giây' },
      { key: 'D', content: '`40` giây' },
    ],
    correctChoice: 'C',
    explanation:
      'Đổi dung lượng tệp sang Megabit: $100\\text{ MB} = 100 \\times 8 = 800\\text{ Mbit}$. Thời gian tải tối thiểu: $t = 800 / 40 = 20\\text{ giây}$. Lưu ý không lấy trực tiếp `100 / 40 = 2.5` vì khác đơn vị Byte và bit.',
  },
  {
    id: 'g10-tin-18',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 2,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'phong-chong-phishing',
    trapTag: 'tin-vao-phan-mem-diet-virus-voi-phishing',
    title: 'Xử lý tình huống email lừa đảo (Phishing)',
    question:
      'Một học sinh nhận được email từ địa chỉ `support@nganhang-xacminh.xyz` thông báo tài khoản sắp bị khóa trong 5 phút và yêu cầu bấm vào đường dẫn `http://nganhang-xacminh.xyz/login` để nhập mật khẩu cùng mã OTP. Xét các nhận định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Tình huống trên mang đầy đủ dấu hiệu của tấn công giả mạo lừa đảo trực tuyến (Phishing).',
        isCorrect: true,
        explain:
          'Đúng: Tạo áp lực thời gian gấp, dùng tên miền lạ không chính thống và yêu cầu nhập mật khẩu/OTP là kịch bản Phishing kinh điển.',
      },
      {
        subId: 'b',
        statement:
          'Giao thức `http://` không mã hóa dữ liệu trên đường truyền nên thông tin nhập vào rất dễ bị đánh cắp hoặc nghe lén.',
        isCorrect: true,
        explain:
          'Đúng: HTTP truyền văn bản thuần (plaintext), khác với HTTPS có mã hóa TLS/SSL.',
      },
      {
        subId: 'c',
        statement:
          'Nếu máy tính đã cài phần mềm diệt virus cập nhật mới nhất thì học sinh có thể yên tâm nhập mật khẩu và OTP vào trang web đó.',
        isCorrect: false,
        explain:
          'Sai: Phần mềm diệt virus không bảo vệ được nếu người dùng tự tay cung cấp mật khẩu và OTP cho trang web lừa đảo.',
      },
      {
        subId: 'd',
        statement:
          'Cách xử lý đúng là không nhấp vào liên kết trong email, không cung cấp OTP và tự kiểm tra trên ứng dụng hoặc trang web chính thức của ngân hàng.',
        isCorrect: true,
        explain:
          'Đúng: Luôn xác minh qua kênh chính thức và tuyệt đối giữ bí mật mã OTP.',
      },
    ],
    explanation:
      'Phishing đánh vào tâm lý người dùng hơn là lỗ hổng kỹ thuật; nhận diện tên miền giả mạo, giao thức không an toàn và tuyệt đối không chia sẻ OTP là nguyên tắc vàng.',
  },
  {
    id: 'g10-tin-19',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 2,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'hieu-suat-truyen-tai-mang',
    trapTag: 'nhan-thay-vi-chia-hieu-suat',
    title: 'Tính thời gian truyền tệp khi có hao hụt hiệu suất',
    question:
      'Một tệp dữ liệu dung lượng `36 MB` (`1 MB = 10^6 Byte`) được gửi qua đường truyền có băng thông lý thuyết `20 Mbps` (`1 Mbps = 10^6 bit/s`). Do chi phí gói tin điều khiển và nhiễu đường truyền, tốc độ truyền dữ liệu hữu ích thực tế chỉ đạt `80%` băng thông lý thuyết. Thời gian truyền hoàn tất tệp là bao nhiêu giây?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`11.52` giây' },
      { key: 'B', content: '`14.4` giây' },
      { key: 'C', content: '`18` giây' },
      { key: 'D', content: '`22.5` giây' },
    ],
    correctChoice: 'C',
    explanation:
      'Dung lượng tệp theo bit: $36 \\times 8 = 288\\text{ Mbit}$. Tốc độ hữu ích thực tế: $20 \\times 80\\% = 16\\text{ Mbps}$. Thời gian truyền: $288 / 16 = 18\\text{ giây}$.',
  },
  {
    id: 'g10-tin-20',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 2,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'phan-tich-luu-luong-phong-may',
    trapTag: 'nham-bang-thong-download-va-upload',
    title: 'Phân tích băng thông LAN và Internet tại phòng máy',
    question:
      'Một phòng máy gồm `30` máy trạm nối vào bộ chuyển mạch (Switch) `1 Gbps`, còn Router trường nối Internet bằng cáp quang có tốc độ tải xuống (Download) `240 Mbps` và tải lên (Upload) `120 Mbps` (`1 Mbps = 10^6 bit/s`, `1 MB = 10^6 Byte`). Giả sử băng thông Internet chia đều khi tất cả máy cùng truy cập và bỏ qua hao hụt giao thức:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Nếu cả `30` máy đồng thời tải xuống cùng một tệp `60 MB` từ Internet, thời gian tối thiểu để cả lớp tải xong là `60` giây.',
        isCorrect: true,
        explain:
          'Đúng: Mỗi máy nhận $240 / 30 = 8\\text{ Mbps} = 1\\text{ MB/s}$, nên tải `60 MB` mất $60 / 1 = 60\\text{ giây}$.',
      },
      {
        subId: 'b',
        statement:
          'Tốc độ truyền nội bộ qua cổng Switch `1 Gbps` trong mạng LAN cao hơn tốc độ tải xuống Internet `240 Mbps` của trường.',
        isCorrect: true,
        explain:
          'Đúng: $1\\text{ Gbps} = 1000\\text{ Mbps} > 240\\text{ Mbps}$, nên chia sẻ tệp qua máy chủ nội bộ LAN sẽ nhanh hơn tải lặp lại từ Internet.',
      },
      {
        subId: 'c',
        statement:
          'Nếu cả `30` máy đồng thời nộp bài (tải lên đám mây) một tệp `15 MB`, tốc độ tải lên trung bình của mỗi máy là `8 Mbps`.',
        isCorrect: false,
        explain:
          'Sai: Nộp bài sử dụng băng thông Upload (`120 Mbps`), chia đều 30 máy chỉ đạt $120 / 30 = 4\\text{ Mbps}$ mỗi máy.',
      },
      {
        subId: 'd',
        statement:
          'Trong tình huống ở ý (c), thời gian tối thiểu để cả `30` máy tải lên hoàn tất tệp `15 MB` là `30` giây.',
        isCorrect: true,
        explain:
          'Đúng: $15\\text{ MB} = 120\\text{ Mbit}$. Với tốc độ `4 Mbps`/máy, thời gian tải lên là $120 / 4 = 30\\text{ giây}$.',
      },
    ],
    explanation:
      'Phân biệt rõ băng thông LAN (Switch), băng thông Download và Upload của đường truyền Internet khi chia sẻ đồng thời cho nhiều máy trạm.',
  },
  {
    id: 'g10-tin-21',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 2,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'sao-luu-du-lieu-dam-may',
    trapTag: 'quen-nhan-so-luong-tep-hoac-doi-bit',
    title: 'Tính thời gian sao lưu dự án lên đám mây',
    question:
      'Một nhóm học sinh tải lên thư mục gồm `15` đoạn video, mỗi video dung lượng `120 MB` (`1 MB = 10^6 Byte`) lên dịch vụ lưu trữ đám mây qua đường truyền có tốc độ tải lên (Upload) thực tế `48 Mbps` (`1 Mbps = 10^6 bit/s`). Hỏi cần tối thiểu bao nhiêu **giây** để tải lên hoàn tất toàn bộ `15` video?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '300',
    explanation:
      'Tổng dung lượng dữ liệu: $15 \\times 120 = 1800\\text{ MB} = 1800 \\times 8 = 14400\\text{ Mbit}$. Thời gian tải lên: $14400 / 48 = 300\\text{ giây}$ (5 phút).',
  },

  // ============================================================================
  // CHƯƠNG 3: ĐẠO ĐỨC, PHÁP LUẬT VÀ VĂN HÓA TRONG MÔI TRƯỜNG SỐ (5 câu: 22..26)
  // ============================================================================
  {
    id: 'g10-tin-22',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 3,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'quyen-tac-gia-so',
    trapTag: 'nham-cong-khai-la-duoc-tu-do-sao-chep',
    title: 'Nhận diện hành vi vi phạm bản quyền số',
    question:
      'Hành vi tải bài viết phân tích và bộ ảnh gốc của người khác trên Internet rồi đăng lại lên trang cá nhân dưới tên mình mà không xin phép, không trích dẫn nguồn là vi phạm quy định nào sau đây?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Vi phạm quy chuẩn tốc độ đường truyền mạng' },
      { key: 'B', content: 'Vi phạm quyền tác giả (xâm phạm quyền sở hữu trí tuệ)' },
      { key: 'C', content: 'Vi phạm giao thức mã hóa dữ liệu' },
      { key: 'D', content: 'Không vi phạm vì nội dung đã đăng công khai trên mạng' },
    ],
    correctChoice: 'B',
    explanation:
      'Nội dung đăng công khai trên Internet vẫn được pháp luật bảo hộ quyền tác giả. Việc sao chép và mạo nhận quyền tác giả là hành vi đạo văn, xâm phạm quyền sở hữu trí tuệ.',
  },
  {
    id: 'g10-tin-23',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 3,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'giay-phep-creative-commons',
    trapTag: 'nham-nc-nd-sa-by',
    title: 'Ý nghĩa ký hiệu NC trong giấy phép Creative Commons',
    question:
      'Trong hệ thống giấy phép chia sẻ mở Creative Commons (CC), điều khoản viết tắt **`NC`** (NonCommercial) quy định điều gì?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Không cần ghi tên tác giả gốc' },
      { key: 'B', content: 'Không được chỉnh sửa, cắt ghép tác phẩm' },
      { key: 'C', content: 'Không được sử dụng tác phẩm cho mục đích thương mại' },
      { key: 'D', content: 'Phải chia sẻ lại tác phẩm theo cùng giấy phép' },
    ],
    correctChoice: 'C',
    explanation:
      'Trong Creative Commons: `BY` = ghi công tác giả, `NC` = phi thương mại (NonCommercial), `ND` = không tạo tác phẩm phái sinh (NoDerivatives), `SA` = chia sẻ tương tự (ShareAlike).',
  },
  {
    id: 'g10-tin-24',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 3,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'luat-an-ninh-mang',
    trapTag: 'hieu-sai-quyen-tu-do-ngon-luan',
    title: 'Các hành vi bị nghiêm cấm theo Luật An ninh mạng',
    question:
      'Theo Luật An ninh mạng Việt Nam, hành vi nào sau đây thuộc nhóm hành vi bị **nghiêm cấm** trên không gian mạng?',
    defaultPoints: 0.25,
    choices: [
      {
        key: 'A',
        content: 'Chia sẻ tài liệu học tập do chính mình biên soạn theo giấy phép CC BY.',
      },
      {
        key: 'B',
        content: 'Phản ánh trung thực góp ý cải thiện dịch vụ qua kênh chăm sóc khách hàng.',
      },
      {
        key: 'C',
        content: 'Tải xuống phần mềm mã nguồn mở từ trang phát hành chính thức.',
      },
      {
        key: 'D',
        content:
          'Đăng tải thông tin bịa đặt, sai sự thật nhằm vu khống, xúc phạm danh dự, nhân phẩm của cá nhân hoặc gây hoang mang trong cộng đồng.',
      },
    ],
    correctChoice: 'D',
    explanation:
      'Luật An ninh mạng nghiêm cấm việc phát tán thông tin sai sự thật, vu khống, làm nhục, xúc phạm danh dự, uy tín tổ chức/cá nhân hoặc gây hoang mang xã hội.',
  },
  {
    id: 'g10-tin-25',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 3,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'bao-ve-du-lieu-ca-nhan-va-van-hoa-so',
    trapTag: 'chu-quan-khi-dang-anh-giay-to',
    title: 'Bảo vệ dữ liệu cá nhân và ứng xử văn hóa số',
    question:
      'Xét các phát biểu về bảo vệ dữ liệu cá nhân, bản quyền và ứng xử văn minh trên không gian mạng:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Đăng ảnh chụp rõ số căn cước công dân hoặc mã vạch vé máy bay ở chế độ công khai có nguy cơ làm lộ dữ liệu cá nhân nhạy cảm.',
        isCorrect: true,
        explain:
          'Đúng: Kẻ xấu có thể khai thác số định danh, mã đặt chỗ và thông tin cá nhân để giả mạo hoặc lừa đảo.',
      },
      {
        subId: 'b',
        statement:
          'Giấy phép `CC BY-SA` cho phép người dùng chỉnh sửa tác phẩm với điều kiện ghi công tác giả và phát hành bản phái sinh theo cùng giấy phép tương tự.',
        isCorrect: true,
        explain:
          'Đúng: `BY` yêu cầu ghi nguồn tác giả, `SA` (ShareAlike) yêu cầu bản phái sinh mang giấy phép giống hệt bản gốc.',
      },
      {
        subId: 'c',
        statement:
          'Mọi hình ảnh tìm thấy qua công cụ tìm kiếm trực tuyến đều tự động miễn phí bản quyền cho mục đích in ấn bán hàng thương mại.',
        isCorrect: false,
        explain:
          'Sai: Công cụ tìm kiếm chỉ lập chỉ mục hình ảnh; người dùng bắt buộc phải kiểm tra rõ giấy phép sử dụng của từng tác phẩm.',
      },
      {
        subId: 'd',
        statement:
          'Khi bất đồng quan điểm trên diễn đàn học tập, nên trao đổi dựa trên lập luận và dẫn chứng khoa học thay vì công kích cá nhân.',
        isCorrect: true,
        explain:
          'Đúng: Đây là chuẩn mực cốt lõi của văn hóa ứng xử văn minh trong môi trường số.',
      },
    ],
    explanation:
      'An toàn và đạo đức số bao gồm bảo mật thông tin định danh cá nhân, tuân thủ giấy phép sở hữu trí tuệ và giao tiếp tôn trọng trên mạng.',
  },
  {
    id: 'g10-tin-26',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 3,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'van-dung-giay-phep-cc',
    trapTag: 'bo-qua-dieu-khoan-nd-khi-chinh-sua',
    title: 'Vận dụng giấy phép CC BY-NC-ND trong tình huống thực tế',
    question:
      'Minh tìm thấy một bức ảnh phong cảnh chất lượng cao được tác giả phát hành dưới giấy phép **`CC BY-NC-ND`** để chuẩn bị cho hoạt động của câu lạc bộ trường. Đánh giá tính **hợp lệ** (không vi phạm giấy phép) của các phương án sử dụng sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Minh giữ nguyên vẹn bức ảnh (không cắt ghép, không chỉnh màu), chèn vào bài thuyết trình phi thương mại của lớp và ghi đầy đủ tên tác giả cùng nguồn.',
        isCorrect: true,
        explain:
          'Đúng (hợp lệ): Tuân thủ đầy đủ cả 3 điều khoản `BY` (ghi công), `NC` (phi thương mại) và `ND` (không sửa đổi).',
      },
      {
        subId: 'b',
        statement:
          'Minh cắt xén khung hình, ghép thêm logo câu lạc bộ và đổi tông màu ảnh để đăng poster sự kiện miễn phí của trường.',
        isCorrect: false,
        explain:
          'Sai (vi phạm): Điều khoản `ND` (NoDerivatives) cấm phân phối các bản đã chỉnh sửa, cắt ghép hoặc biến đổi từ ảnh gốc.',
      },
      {
        subId: 'c',
        statement:
          'Minh giữ nguyên ảnh gốc, ghi rõ tên tác giả rồi in lên bưu thiếp bán kinh doanh thu lợi nhuận.',
        isCorrect: false,
        explain:
          'Sai (vi phạm): Điều khoản `NC` (NonCommercial) cấm sử dụng tác phẩm cho mục đích thương mại.',
      },
      {
        subId: 'd',
        statement:
          'Nếu tác giả chuyển giấy phép bức ảnh sang `CC BY`, Minh được phép chỉnh sửa ảnh và dùng cho cả dự án thương mại miễn là ghi công tác giả.',
        isCorrect: true,
        explain:
          'Đúng (hợp lệ): `CC BY` là giấy phép mở nhất trong nhóm có điều kiện, chỉ yêu cầu ghi công tác giả.',
      },
    ],
    explanation:
      'Khi áp dụng giấy phép Creative Commons kết hợp nhiều điều khoản (`BY-NC-ND`), người sử dụng phải thỏa mãn đồng thời TẤT CẢ các ràng buộc có trong chuỗi ký hiệu.',
  },

  // ============================================================================
  // CHƯƠNG 4: THIẾT KẾ ĐỒ HỌA VECTƠ (6 câu: g10-tin-27 .. g10-tin-32)
  // ============================================================================
  {
    id: 'g10-tin-27',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 4,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'do-hoa-bitmap-va-vector',
    trapTag: 'nham-svg-voi-png-jpg',
    title: 'Định dạng tệp đồ họa vectơ chuẩn trong Inkscape',
    question:
      'Định dạng tệp nào sau đây là định dạng ảnh đồ họa **vectơ** tiêu chuẩn của phần mềm Inkscape, cho phép phóng to không giới hạn mà không bị vỡ hạt?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`.jpg`' },
      { key: 'B', content: '`.png`' },
      { key: 'C', content: '`.bmp`' },
      { key: 'D', content: '`.svg`' },
    ],
    correctChoice: 'D',
    explanation:
      '`.svg` (Scalable Vector Graphics) lưu đối tượng dưới dạng phương trình toán học và tọa độ nên giữ sắc nét ở mọi mức phóng to; trong khi `.jpg`, `.png`, `.bmp` là định dạng ảnh bitmap (điểm ảnh).',
  },
  {
    id: 'g10-tin-28',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 4,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'phep-toan-path-inkscape',
    trapTag: 'nham-doi-tuong-tren-va-duoi-trong-difference',
    title: 'Kết quả phép toán Path Difference trong Inkscape',
    question:
      'Trong Inkscape, có hai đối tượng xếp chồng một phần lên nhau: hình tròn nằm **ở lớp trên** và hình vuông nằm **ở lớp dưới**. Khi chọn cả hai đối tượng rồi thực hiện lệnh **`Path -> Difference`** (Hiệu), kết quả thu được là gì?',
    defaultPoints: 0.25,
    choices: [
      {
        key: 'A',
        content: 'Hợp nhất cả hình vuông và hình tròn thành một đối tượng duy nhất.',
      },
      {
        key: 'B',
        content:
          'Phần hình vuông ở lớp dưới sau khi đã bị cắt bỏ phần giao với hình tròn ở lớp trên.',
      },
      {
        key: 'C',
        content: 'Chỉ giữ lại phần diện tích giao nhau giữa hình tròn và hình vuông.',
      },
      {
        key: 'D',
        content: 'Phần hình tròn ở lớp trên bị cắt khuyết bởi hình vuông ở lớp dưới.',
      },
    ],
    correctChoice: 'B',
    explanation:
      'Trong Inkscape, `Path -> Difference` luôn lấy đối tượng ở dưới trừ đi phần giao với đối tượng ở trên (và xóa đối tượng ở trên). Hợp nhất là `Union`, giữ phần giao là `Intersection`.',
  },
  {
    id: 'g10-tin-29',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'duong-cong-bezier-va-nut',
    trapTag: 'nham-nut-tron-va-nut-goc',
    title: 'Chọn loại nút trên đường cong Bézier trong Inkscape',
    question:
      'Khi vẽ cánh hoa hoặc biểu tượng bằng đường cong Bézier trong Inkscape (công cụ *Edit paths by nodes* - phím `N`), để tại một nút nối hai nhánh cong tạo thành **góc nhọn** sao cho hai tay nắm điều khiển có thể xoay hướng và đổi độ dài hoàn toàn độc lập nhau, ta chuyển nút đó sang loại nào?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Nút góc (*Corner node*)' },
      { key: 'B', content: 'Nút trơn (*Smooth node*)' },
      { key: 'C', content: 'Nút đối xứng (*Symmetric node*)' },
      { key: 'D', content: 'Nút tự động làm mượt (*Auto-smooth node*)' },
    ],
    correctChoice: 'A',
    explanation:
      'Nút góc (*Corner node*) cho phép hai tay nắm điều khiển hai bên nút di chuyển hoàn toàn độc lập, tạo đỉnh nhọn sắc nét. Ngược lại, nút trơn và nút đối xứng giữ hai tay nắm thẳng hàng để tạo đường cong mượt.',
  },
  {
    id: 'g10-tin-30',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'do-phan-giai-dpi-in-an',
    trapTag: 'nhan-thay-vi-chia-dpi',
    title: 'Tính diện tích bản in từ độ phân giải và DPI',
    question:
      'Một ảnh áp phích xuất từ Inkscape sang định dạng PNG có kích thước `3600 x 2400` điểm ảnh (pixel). Nếu in bức ảnh này giữ nguyên tỉ lệ ở độ phân giải chuẩn `300 DPI` (`300` điểm ảnh trên mỗi inch), diện tích bản in thu được là bao nhiêu **inch vuông**?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '96',
    explanation:
      'Chiều rộng bản in: $3600 / 300 = 12\\text{ inch}$. Chiều cao bản in: $2400 / 300 = 8\\text{ inch}$. Diện tích bản in: $12 \\times 8 = 96\\text{ inch}^2$.',
  },
  {
    id: 'g10-tin-31',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'so-sanh-dung-luong-vector-bitmap',
    trapTag: 'quen-kenh-alpha-32bit-hoac-binh-phuong-dpi',
    title: 'So sánh dung lượng ảnh bitmap RGBA với tệp SVG',
    question:
      'Một biểu trưng (logo) ở định dạng vectơ `.svg` chỉ có dung lượng `4 KB`. Khi xuất biểu trưng này sang ảnh bitmap RGBA không nén (`32 bit`/điểm ảnh gồm 4 kênh màu Đỏ, Lục, Lam, Độ trong suốt) với kích thước bản in `4 inch x 4 inch` ở mật độ `256 DPI` (bỏ qua tiêu đề tệp), dung lượng tệp bitmap lớn gấp bao nhiêu lần tệp `.svg` `4 KB` (quy ước `1 KB = 1024 Byte`)?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '1024',
    explanation:
      'Kích thước ảnh bitmap: $(4 \\times 256) \\times (4 \\times 256) = 1024 \\times 1024$ điểm ảnh. Mỗi điểm ảnh tốn $32\\text{ bit} = 4\\text{ Byte}$. Dung lượng bitmap $= 1024 \\times 1024 \\times 4\\text{ Byte} = 4096\\text{ KB}$. Tỉ số: $4096 / 4 = 1024$ lần.',
  },
  {
    id: 'g10-tin-32',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'phep-toan-path-exclusion',
    trapTag: 'tru-1-lan-phan-giao-thay-vi-2-lan',
    title: 'Tính diện tích hình sau phép toán Path Exclusion',
    question:
      'Trên bản vẽ Inkscape, ta đặt hai hình vuông `A` và `B` cùng kích thước `20 x 20` (mỗi hình có diện tích `400` đơn vị vuông) chồng lên nhau sao cho phần giao của `A` và `B` là một hình vuông nhỏ kích thước `8 x 8`. Nếu chọn cả hai hình rồi áp dụng phép toán **`Path -> Exclusion`** (loại trừ phần giao chung của cả hai hình), tổng diện tích phần hình tô màu còn lại là bao nhiêu đơn vị vuông?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '672',
    explanation:
      'Phép `Path -> Exclusion` tương ứng phép XOR hình học: giữ lại các phần chỉ thuộc `A` hoặc chỉ thuộc `B`, bỏ phần giao $A \\cap B$ ở cả hai hình. Diện tích còn lại: $S = S_A + S_B - 2\\cdot S_{A\\cap B} = 400 + 400 - 2 \\times 64 = 672$.',
  },

  // ============================================================================
  // CHƯƠNG 5: LẬP TRÌNH PYTHON CƠ BẢN & CẤU TRÚC ĐIỀU KHIỂN (14 câu: 33..46)
  // ============================================================================
  {
    id: 'g10-tin-33',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'quy-tac-dat-ten-bien-python',
    trapTag: 'dat-ten-bat-dau-bang-so-hoac-dau-gach-ngang',
    title: 'Quy tắc đặt tên biến hợp lệ trong Python',
    question: 'Trong Python, tên nào sau đây là tên biến **hợp lệ**?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`10a_diem`' },
      { key: 'B', content: '`diem_tb_10`' },
      { key: 'C', content: '`tong-so`' },
      { key: 'D', content: '`for`' },
    ],
    correctChoice: 'B',
    explanation:
      'Tên biến Python chỉ gồm chữ cái, chữ số và dấu gạch dưới `_`, không bắt đầu bằng chữ số (`10a_diem` sai), không chứa dấu gạch ngang `-` (`tong-so` sai) và không trùng từ khóa (`for` sai). Do đó `diem_tb_10` hợp lệ.',
  },
  {
    id: 'g10-tin-34',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'kieu-du-lieu-ham-input',
    trapTag: 'tuong-input-tu-ep-kieu-int',
    title: 'Kiểu dữ liệu trả về của hàm input() trong Python',
    question:
      'Khi thực thi câu lệnh `x = input("Nhập một số: ")` và người dùng gõ `25` rồi nhấn Enter, kiểu dữ liệu của biến `x` là gì?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`int`' },
      { key: 'B', content: '`float`' },
      { key: 'C', content: '`str`' },
      { key: 'D', content: '`bool`' },
    ],
    correctChoice: 'C',
    explanation:
      'Hàm `input()` trong Python luôn trả về một xâu ký tự (`str`), bất kể người dùng gõ chữ hay số. Muốn tính toán số học cần ép kiểu như `int(input())` hoặc `float(input())`.',
  },
  {
    id: 'g10-tin-35',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'vong-lap-for-range',
    trapTag: 'nham-can-tren-range-duoc-lay',
    title: 'Dãy giá trị sinh bởi hàm range(start, stop, step)',
    question:
      'Trong vòng lặp `for i in range(2, 10, 3):`, biến `i` lần lượt nhận các giá trị nào sau đây?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`2, 5, 8`' },
      { key: 'B', content: '`2, 5, 8, 10`' },
      { key: 'C', content: '`3, 6, 9`' },
      { key: 'D', content: '`2, 4, 6, 8`' },
    ],
    correctChoice: 'A',
    explanation:
      '`range(2, 10, 3)` bắt đầu từ `2`, mỗi bước tăng `3` và dừng trước `10` (không lấy cận trên `10`), nên sinh các giá trị `2, 5, 8`.',
  },
  {
    id: 'g10-tin-36',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'toan-tu-so-hoc-python',
    trapTag: 'sai-thu-tu-uu-tien-luy-thua-va-chia-du',
    title: 'Thứ tự ưu tiên toán tử //, %, ** trong Python',
    question:
      'Giá trị của biểu thức Python `17 // 5 + 17 % 5 * 2 ** 2` bằng bao nhiêu?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`10`' },
      { key: 'B', content: '`11`' },
      { key: 'C', content: '`20`' },
      { key: 'D', content: '`15`' },
    ],
    correctChoice: 'B',
    explanation:
      'Ưu tiên: `**` trước -> `2 ** 2 = 4`; tiếp theo `//`, `%`, `*` từ trái sang phải -> `17 // 5 = 3` và `17 % 5 * 4 = 2 * 4 = 8`; cuối cùng cộng: `3 + 8 = 11`.',
  },
  {
    id: 'g10-tin-37',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'cau-truc-if-elif-else',
    trapTag: 'tuong-elif-van-chay-khi-if-da-dung',
    title: 'Luồng thực thi cấu trúc if-elif-else',
    question:
      'Cho đoạn chương trình Python:\n```python\nx = 12\nif x % 2 == 0:\n    kq = x + 3\nelif x % 3 == 0:\n    kq = x + 5\nelse:\n    kq = x\nprint(kq)\n```\nKết quả in ra màn hình là bao nhiêu?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`12`' },
      { key: 'B', content: '`20`' },
      { key: 'C', content: '`17`' },
      { key: 'D', content: '`15`' },
    ],
    correctChoice: 'D',
    explanation:
      'Với `x = 12`, điều kiện đầu tiên `x % 2 == 0` đúng nên thực hiện `kq = 12 + 3 = 15` và bỏ qua toàn bộ các nhánh `elif`, `else` còn lại.',
  },
  {
    id: 'g10-tin-38',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'break-va-continue-python',
    trapTag: 'nham-tac-dung-continue-va-break',
    title: 'Phân biệt lệnh continue và break trong vòng lặp',
    question:
      'Cho đoạn mã Python sau:\n```python\ns = 0\nfor i in range(1, 7):\n    if i % 2 == 0:\n        continue\n    s += i\nprint(s)\n```\nĐánh giá tính Đúng/Sai của các nhận định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Biến `i` duyệt qua các giá trị nguyên từ `1` đến `6`.',
        isCorrect: true,
        explain:
          'Đúng: `range(1, 7)` sinh các số `1, 2, 3, 4, 5, 6`.',
      },
      {
        subId: 'b',
        statement:
          'Lệnh `continue` làm kết thúc hoàn toàn vòng lặp `for` ngay khi gặp `i = 2`.',
        isCorrect: false,
        explain:
          'Sai: `continue` chỉ bỏ qua phần còn lại của lượt lặp hiện tại và chuyển ngay sang giá trị `i` tiếp theo.',
      },
      {
        subId: 'c',
        statement: 'Kết quả cuối cùng in ra màn hình là `9`.',
        isCorrect: true,
        explain:
          'Đúng: Các số chẵn `2, 4, 6` bị bỏ qua; tổng các số lẻ `1 + 3 + 5 = 9`.',
      },
      {
        subId: 'd',
        statement:
          'Nếu thay từ khóa `continue` bằng `break`, chương trình sẽ in ra `1`.',
        isCorrect: true,
        explain:
          'Đúng: Khi `i = 1` cộng `s = 1`; sang `i = 2` gặp `break` thoát hẳn vòng lặp nên in ra `1`.',
      },
    ],
    explanation:
      '`continue` bỏ qua lượt lặp hiện tại, còn `break` thoát hẳn khỏi vòng lặp gần nhất bao quanh nó.',
  },
  {
    id: 'g10-tin-39',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'truy-vet-vong-lap-while',
    trapTag: 'dem-thieu-hoac-du-1-buoc-while',
    title: 'Truy vết số bước lặp của vòng while',
    question:
      'Đoạn chương trình Python sau in ra kết quả nào?\n```python\nn = 25\ncnt = 0\nwhile n > 1:\n    if n % 2 == 0:\n        n //= 2\n    else:\n        n = n - 1\n    cnt += 1\nprint(cnt)\n```',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`5`' },
      { key: 'B', content: '`6`' },
      { key: 'C', content: '`7`' },
      { key: 'D', content: '`8`' },
    ],
    correctChoice: 'B',
    explanation:
      'Truy vết từng bước của `(n, cnt)`: `25 -> 24 (1) -> 12 (2) -> 6 (3) -> 3 (4) -> 2 (5) -> 1 (6)`. Khi `n = 1`, điều kiện `n > 1` sai nên dừng và in `6`.',
  },
  {
    id: 'g10-tin-40',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'chia-nguyen-chia-du-so-am',
    trapTag: 'nham-quy-tac-lam-tron-ve-0',
    title: 'Phép chia nguyên và chia dư với số âm trong Python',
    question:
      'Trong Python, phép chia lấy nguyên `//` làm tròn xuống về phía âm vô cực và luôn thỏa mãn đẳng thức `a == (a // b) * b + (a % b)`. Câu lệnh `print(-13 // 4, -13 % 4)` in ra kết quả nào?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`-3 -1`' },
      { key: 'B', content: '`-3 1`' },
      { key: 'C', content: '`-4 3`' },
      { key: 'D', content: '`-4 -3`' },
    ],
    correctChoice: 'C',
    explanation:
      'Ta có `-13 / 4 = -3.25`, làm tròn xuống số nguyên gần nhất nhỏ hơn là `-4`, nên `-13 // 4 = -4`. Khi đó `-13 % 4 = -13 - (-4) * 4 = 3`.',
  },
  {
    id: 'g10-tin-41',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'vong-lap-long-nhau',
    trapTag: 'nham-so-cap-tam-giac-va-hinh-vuong',
    title: 'Phân tích vòng lặp lồng nhau đếm cặp số',
    question:
      'Cho đoạn mã Python sau:\n```python\ntotal = 0\nfor i in range(1, 5):\n    for j in range(i, 5):\n        if (i + j) % 2 == 0:\n            total += 1\nprint(total)\n```\nĐánh giá tính Đúng/Sai của các nhận định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Tổng số lần lệnh kiểm tra `if (i + j) % 2 == 0:` được thực thi là `10`.',
        isCorrect: true,
        explain:
          'Đúng: Với `i = 1, 2, 3, 4`, vòng `j` chạy lần lượt `4, 3, 2, 1` lần. Tổng: $4 + 3 + 2 + 1 = 10$ lần.',
      },
      {
        subId: 'b',
        statement:
          'Mọi cặp có `i == j` đều thỏa mãn điều kiện để tăng `total` thêm `1`.',
        isCorrect: true,
        explain:
          'Đúng: Khi `i == j`, tổng `i + j = 2i` luôn là số chẵn nên chia hết cho `2`.',
      },
      {
        subId: 'c',
        statement: 'Giá trị in ra màn hình của biến `total` là `6`.',
        isCorrect: true,
        explain:
          'Đúng: Các cặp thỏa mãn gồm `(1,1), (1,3), (2,2), (2,4), (3,3), (4,4)` — tổng cộng đúng `6` cặp.',
      },
      {
        subId: 'd',
        statement:
          'Nếu sửa vòng trong thành `for j in range(1, 5):`, giá trị `total` sẽ tăng gấp đôi lên thành `12`.',
        isCorrect: false,
        explain:
          'Sai: Trên lưới `4 x 4`, có 2 số lẻ và 2 số chẵn mỗi chiều nên số cặp cùng tính chẵn lẻ là $2\\times 2 + 2\\times 2 = 8$, không phải `12` (các cặp `i == j` không bị nhân đôi).',
      },
    ],
    explanation:
      'Vòng lặp lồng `j in range(i, 5)` duyệt các cặp không thứ tự `(i, j)` với `1 <= i <= j <= 4`. Tổng `i + j` chẵn khi `i` và `j` cùng chẵn hoặc cùng lẻ.',
  },
  {
    id: 'g10-tin-42',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'go-loi-kiem-tra-so-nguyen-to',
    trapTag: 'ghi-de-bien-co-trong-nhanh-else',
    title: 'Phát hiện lỗi logic trong hàm kiểm tra số nguyên tố',
    question:
      'Bạn Lan viết đoạn mã kiểm tra số nguyên `n >= 2` có phải số nguyên tố hay không:\n```python\nis_prime = True\nfor i in range(2, n):\n    if n % i == 0:\n        is_prime = False\n    else:\n        is_prime = True\n```\nĐánh giá tính Đúng/Sai của các nhận định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Với `n = 7`, sau vòng lặp biến `is_prime` mang giá trị `True`.',
        isCorrect: true,
        explain:
          'Đúng: `7` không chia hết cho số nào trong `2..6`, nên luôn đi vào nhánh `else` và kết thúc với `True`.',
      },
      {
        subId: 'b',
        statement: 'Với `n = 9`, sau vòng lặp biến `is_prime` mang giá trị `False`.',
        isCorrect: false,
        explain:
          'Sai: Tại `i = 3`, `is_prime` thành `False`, nhưng các lượt sau (`i = 4..8`) `9 % i != 0` nên nhánh `else` lại ghi đè thành `True`!',
      },
      {
        subId: 'c',
        statement:
          'Lỗi logic xuất phát từ nhánh `else: is_prime = True` làm mất kết quả đã phát hiện ước số ở lượt lặp trước.',
        isCorrect: true,
        explain:
          'Đúng: Đoạn mã thực chất chỉ kiểm tra xem `n` có chia hết cho `n - 1` hay không ở lượt cuối cùng.',
      },
      {
        subId: 'd',
        statement:
          'Để sửa đúng và chạy nhanh hơn, cần xóa nhánh `else: is_prime = True`, thêm `break` sau `is_prime = False` và có thể chỉ duyệt `i` đến `int(n ** 0.5) + 1`.',
        isCorrect: true,
        explain:
          'Đúng: Gặp ước đầu tiên thì gán `False` rồi dừng ngay; hợp số `n` luôn có ít nhất một ước không vượt quá $\\sqrt{n}$.',
      },
    ],
    explanation:
      'Đây là lỗi kinh điển khi dùng biến cờ (flag) trong vòng lặp: không bao giờ gán lại giá trị ban đầu trong nhánh `else` bên trong vòng duyệt tìm phản ví dụ.',
  },
  {
    id: 'g10-tin-43',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'tach-chu-so-bang-while',
    trapTag: 'cong-nham-chu-so-le-thay-vi-cong-1',
    title: 'Truy vết tách chữ số bằng vòng lặp while',
    question:
      'Cho đoạn chương trình Python:\n```python\nn = 48275\ns = 0\nwhile n > 0:\n    d = n % 10\n    if d % 2 == 0:\n        s = s + d\n    else:\n        s = s + 1\n    n //= 10\nprint(s)\n```\nHỏi giá trị nguyên in ra màn hình là bao nhiêu?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '16',
    explanation:
      'Tách các chữ số từ phải sang trái: `5` (lẻ -> `+1`), `7` (lẻ -> `+1`), `2` (chẵn -> `+2`), `8` (chẵn -> `+8`), `4` (chẵn -> `+4`). Tổng `s = 1 + 1 + 2 + 8 + 4 = 16`.',
  },
  {
    id: 'g10-tin-44',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'for-else-va-so-nguyen-to',
    trapTag: 'nham-else-cua-for-voi-else-cua-if',
    title: 'Truy vết cấu trúc for-else tính tổng số nguyên tố',
    question:
      'Trong Python, khối `else` gắn cùng cấp với vòng lặp `for` chỉ chạy khi vòng `for` kết thúc bình thường (không gặp `break`). Đoạn mã sau in ra giá trị nào?\n```python\nans = 0\nfor x in range(10, 21):\n    for d in range(2, int(x ** 0.5) + 1):\n        if x % d == 0:\n            break\n    else:\n        ans += x\nprint(ans)\n```',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`41`' },
      { key: 'B', content: '`165`' },
      { key: 'C', content: '`77`' },
      { key: 'D', content: '`60`' },
    ],
    correctChoice: 'D',
    explanation:
      'Khối `else` chỉ thực thi khi `x` không có ước nào từ `2` đến $\\lfloor\\sqrt{x}\\rfloor$, tức là `x` là số nguyên tố. Trong đoạn `[10, 20]` các số nguyên tố là `11, 13, 17, 19`. Tổng `ans = 11 + 13 + 17 + 19 = 60`.',
  },
  {
    id: 'g10-tin-45',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'thuat-toan-euclid-while',
    trapTag: 'nham-gan-dong-thoi-a-b',
    title: 'Truy vết thuật toán Euclid và đếm số bước lặp',
    question:
      'Cho đoạn mã Python thực hiện phép gán đồng thời:\n```python\na, b = 84, 30\nsteps = 0\nwhile b != 0:\n    a, b = b, a % b\n    steps += 1\nprint(a * 10 + steps)\n```\nHỏi giá trị nguyên in ra màn hình là bao nhiêu?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '63',
    explanation:
      'Lượt 1: `a, b = 30, 84 % 30 = (30, 24)`, `steps = 1`. Lượt 2: `a, b = 24, 30 % 24 = (24, 6)`, `steps = 2`. Lượt 3: `a, b = 6, 24 % 6 = (6, 0)`, `steps = 3`. Kết thúc vòng lặp với `a = 6`, `steps = 3` -> `6 * 10 + 3 = 63`.',
  },
  {
    id: 'g10-tin-46',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'ket-hop-dieu-kien-logic-for',
    trapTag: 'quen-loai-boi-chung-cua-3-va-5',
    title: 'Đếm số thỏa mãn biểu thức lôgic kết hợp',
    question:
      'Cho đoạn mã Python:\n```python\ncount = 0\nfor x in range(1, 31):\n    if (x % 3 == 0 or x % 5 == 0) and not (x % 15 == 0):\n        count += 1\nprint(count)\n```\nHỏi chương trình in ra số nguyên nào?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '12',
    explanation:
      'Trong đoạn `[1, 30]`: có `10` bội của `3`, `6` bội của `5`, và `2` bội chung của cả hai là `15, 30`. Số phần tử chia hết cho `3` hoặc `5` là `10 + 6 - 2 = 14`. Loại trừ `2` số chia hết cho `15` còn `14 - 2 = 12`.',
  },

  // ============================================================================
  // CHƯƠNG 6: LIST, STRING, HÀM DEF & KIỂM THỬ/GỠ LỖI (14 câu: 47..60)
  // ============================================================================
  {
    id: 'g10-tin-47',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'chi-so-am-danh-sach',
    trapTag: 'nham-chi-so-am-bat-dau-tu-0',
    title: 'Truy cập phần tử danh sách bằng chỉ số âm',
    question:
      'Cho danh sách `a = [10, 20, 30, 40, 50]`. Giá trị của biểu thức `a[-2]` trong Python là bao nhiêu?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`20`' },
      { key: 'B', content: '`30`' },
      { key: 'C', content: '`40`' },
      { key: 'D', content: '`50`' },
    ],
    correctChoice: 'C',
    explanation:
      'Trong Python, chỉ số âm đếm ngược từ cuối danh sách: `a[-1]` là `50` (phần tử cuối), `a[-2]` là `40` (phần tử kế cuối).',
  },
  {
    id: 'g10-tin-48',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'phuong-thuc-list',
    trapTag: 'nham-append-va-pop',
    title: 'Thêm phần tử vào cuối danh sách Python',
    question:
      'Để thêm một phần tử `x` vào **cuối** danh sách `ds` trong Python, ta sử dụng phương thức nào sau đây?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`ds.append(x)`' },
      { key: 'B', content: '`ds.pop(x)`' },
      { key: 'C', content: '`ds.remove(x)`' },
      { key: 'D', content: '`ds.split(x)`' },
    ],
    correctChoice: 'A',
    explanation:
      '`ds.append(x)` bổ sung `x` vào vị trí cuối danh sách; `pop()` và `remove()` dùng để xóa phần tử; `split()` là phương thức tách xâu ký tự.',
  },
  {
    id: 'g10-tin-49',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'khai-bao-ham-python',
    trapTag: 'nham-def-voi-function',
    title: 'Từ khóa định nghĩa hàm và trả về giá trị',
    question:
      'Trong Python, cặp từ khóa nào lần lượt dùng để **định nghĩa một hàm** và **trả về giá trị kết quả** của hàm cho nơi gọi?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`func` và `output`' },
      { key: 'B', content: '`function` và `print`' },
      { key: 'C', content: '`define` và `yield`' },
      { key: 'D', content: '`def` và `return`' },
    ],
    correctChoice: 'D',
    explanation:
      'Python dùng `def ten_ham(tham_so):` để khai báo hàm và `return gia_tri` để trả kết quả về cho lời gọi hàm (khác với `print` chỉ hiển thị ra màn hình).',
  },
  {
    id: 'g10-tin-50',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'cat-xau-slicing',
    trapTag: 'nham-vi-tri-bat-dau-va-buoc-nhay',
    title: 'Cắt xâu ký tự với bước nhảy (slicing)',
    question:
      'Cho xâu ký tự `s = "SCHOOLIFY"`. Giá trị của biểu thức cắt xâu `s[1:6:2]` là gì?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`"COL"`' },
      { key: 'B', content: '`"SHL"`' },
      { key: 'C', content: '`"CHO"`' },
      { key: 'D', content: '`"COLI"`' },
    ],
    correctChoice: 'A',
    explanation:
      'Chỉ số của `"SCHOOLIFY"`: `0:S, 1:C, 2:H, 3:O, 4:O, 5:L, 6:I, 7:F, 8:Y`. Phép `s[1:6:2]` lấy các chỉ số `1, 3, 5` (dừng trước `6`), thu được `"COL"`.',
  },
  {
    id: 'g10-tin-51',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'split-va-join-string',
    trapTag: 'lay-nham-phan-tu-thu-3-trong-slice',
    title: 'Kết hợp phương thức split() và join()',
    question:
      'Cho đoạn chương trình Python:\n```python\ns = "Tin-hoc-lop-10"\nparts = s.split("-")\nprint("_".join(parts[1:3]))\n```\nKết quả in ra màn hình là gì?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`Tin_hoc_lop`' },
      { key: 'B', content: '`hoc_lop`' },
      { key: 'C', content: '`hoc_lop_10`' },
      { key: 'D', content: '`Tin_hoc`' },
    ],
    correctChoice: 'B',
    explanation:
      '`s.split("-")` tạo danh sách `["Tin", "hoc", "lop", "10"]`. Lát cắt `parts[1:3]` gồm `["hoc", "lop"]`, nối lại bằng `"_"` cho `"hoc_lop"`.',
  },
  {
    id: 'g10-tin-52',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'bat-bien-string-va-tham-chieu-list',
    trapTag: 'tuong-phep-gan-list-tao-ban-sao-doc-lap',
    title: 'Tính bất biến của xâu và tham chiếu danh sách',
    question:
      'Xét các đặc điểm của kiểu xâu ký tự (`str`) và danh sách (`list`) trong Python:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Xâu ký tự là kiểu dữ liệu bất biến (immutable), nên đoạn mã `s = "abc"; s[0] = "A"` sẽ phát sinh lỗi `TypeError`.',
        isCorrect: true,
        explain:
          'Đúng: Python không cho phép gán sửa trực tiếp từng ký tự trong một đối tượng `str` đã tạo.',
      },
      {
        subId: 'b',
        statement:
          'Sau khi chạy `a = [1, 2, 3]; b = a; b.append(4)`, danh sách `a` vẫn giữ nguyên là `[1, 2, 3]`.',
        isCorrect: false,
        explain:
          'Sai: Phép gán `b = a` chỉ sao chép tham chiếu; `a` và `b` cùng trỏ tới một danh sách nên `a` cũng trở thành `[1, 2, 3, 4]`.',
      },
      {
        subId: 'c',
        statement:
          'Hàm `len("Tin 10")` trả về `6` vì ký tự dấu cách cũng được tính là một ký tự của xâu.',
        isCorrect: true,
        explain:
          'Đúng: Xâu `"Tin 10"` gồm 6 ký tự: `T, i, n, (dấu cách), 1, 0`.',
      },
      {
        subId: 'd',
        statement:
          'Biểu thức `a[::-1]` tạo ra một danh sách mới chứa các phần tử của `a` theo thứ tự đảo ngược.',
        isCorrect: true,
        explain:
          'Đúng: Slicing với bước nhảy `-1` duyệt ngược toàn bộ danh sách và trả về bản sao mới.',
      },
    ],
    explanation:
      'Hiểu sự khác biệt giữa kiểu bất biến (`str`) và kiểu khả biến (`list`) giúp tránh lỗi tham chiếu ngoài ý muốn khi truyền và sao chép danh sách.',
  },
  {
    id: 'g10-tin-53',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'pham-vi-bien-local-global',
    trapTag: 'tuong-bien-cuc-bo-lam-doi-bien-toan-cuc',
    title: 'Phạm vi biến cục bộ và biến toàn cục trong hàm',
    question:
      'Cho đoạn chương trình Python:\n```python\nx = 10\ndef update(val):\n    x = val + 5\n    return x * 2\ny = update(x)\nprint(x, y)\n```\nKết quả in ra màn hình là gì?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`15 30`' },
      { key: 'B', content: '`10 30`' },
      { key: 'C', content: '`10 20`' },
      { key: 'D', content: '`30 30`' },
    ],
    correctChoice: 'B',
    explanation:
      'Trong hàm `update`, câu lệnh `x = val + 5` tạo biến cục bộ `x = 15` (không khai báo `global x`), hàm trả về `15 * 2 = 30`. Biến toàn cục `x` bên ngoài vẫn giữ nguyên là `10`, nên in ra `10 30`.',
  },
  {
    id: 'g10-tin-54',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'go-loi-xoa-phan-tu-list-trong-for',
    trapTag: 'xoa-truc-tiep-tren-list-dang-duyet',
    title: 'Gỡ lỗi xóa phần tử danh sách trong vòng lặp for',
    question:
      'Bạn Nam viết đoạn mã nhằm xóa toàn bộ các số chẵn khỏi danh sách `nums`:\n```python\nnums = [2, 4, 5, 6, 8, 9]\nfor x in nums:\n    if x % 2 == 0:\n        nums.remove(x)\nprint(nums)\n```\nĐánh giá tính Đúng/Sai của các nhận định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Đoạn mã trên chạy đúng ý đồ và in ra `[5, 9]`.',
        isCorrect: false,
        explain:
          'Sai: Khi xóa `2` ở chỉ số `0`, phần tử `4` dồn lên chỉ số `0` còn vòng lặp tiến sang chỉ số `1` (`5`), nên `4` bị bỏ sót; tương tự `8` cũng bị bỏ sót.',
      },
      {
        subId: 'b',
        statement:
          'Nguyên nhân gây lỗi là thao tác xóa làm thay đổi chỉ số phần tử ngay trên danh sách đang được vòng `for` duyệt.',
        isCorrect: true,
        explain:
          'Đúng: Thay đổi cấu trúc list trong khi lặp trực tiếp trên nó gây trượt chỉ số (index shifting).',
      },
      {
        subId: 'c',
        statement: 'Kết quả thực tế mà chương trình in ra là `[4, 5, 8, 9]`.',
        isCorrect: true,
        explain:
          'Đúng: Chỉ `2` và `6` bị xóa, còn `4` và `8` bị nhảy cóc nên kết quả là `[4, 5, 8, 9]`.',
      },
      {
        subId: 'd',
        statement:
          'Sửa thành `nums = [x for x in nums if x % 2 != 0]` hoặc duyệt trên bản sao `for x in nums[:]:` sẽ cho kết quả đúng `[5, 9]`.',
        isCorrect: true,
        explain:
          'Đúng: Tạo danh sách mới hoặc lặp qua bản sao `nums[:]` tránh hoàn toàn hiện tượng trượt chỉ số.',
      },
    ],
    explanation:
      'Không nên xóa phần tử trực tiếp khỏi danh sách đang duyệt bằng `for`; hãy lọc sang danh sách mới hoặc lặp trên bản sao nông `nums[:]`.',
  },
  {
    id: 'g10-tin-55',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'xu-ly-tu-trong-xau',
    trapTag: 'bo-sot-tu-co-do-dai-bang-3',
    title: 'Tính tổng độ dài các từ thỏa điều kiện trong xâu',
    question:
      'Cho đoạn mã Python:\n```python\nwords = "Python la ngon ngu lap trinh de hoc".split()\nans = 0\nfor w in words:\n    if len(w) >= 3:\n        ans += len(w)\nprint(ans)\n```\nHỏi chương trình in ra số nguyên nào?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '24',
    explanation:
      'Độ dài từng từ: `"Python"(6), "la"(2), "ngon"(4), "ngu"(3), "lap"(3), "trinh"(5), "de"(2), "hoc"(3)`. Các từ có độ dài `>= 3` có tổng: `6 + 4 + 3 + 3 + 5 + 3 = 24`.',
  },
  {
    id: 'g10-tin-56',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'tham-so-mac-dinh-kha-bien',
    trapTag: 'tuong-tham-so-mac-dinh-list-khoi-tao-lai-moi-lan-goi',
    title: 'Bẫy tham số mặc định dạng danh sách trong Python',
    question:
      'Cho đoạn chương trình Python:\n```python\ndef push(v, arr=[]):\n    arr.append(v)\n    return arr\n\na = push(1)\nb = push(2)\nc = push(3, [10])\nprint(len(a), sum(b), sum(c))\n```\nKết quả in ra màn hình là gì?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '`1 2 13`' },
      { key: 'B', content: '`1 3 13`' },
      { key: 'C', content: '`2 3 13`' },
      { key: 'D', content: '`2 2 16`' },
    ],
    correctChoice: 'C',
    explanation:
      'Giá trị mặc định `arr=[]` chỉ được tạo MỘT lần khi định nghĩa hàm. Do đó `a` và `b` cùng trỏ tới danh sách mặc định đó -> sau `push(2)`, cả `a` và `b` đều là `[1, 2]`. Còn `c` dùng đối số mới `[10]` nên `c = [10, 3]`. Vậy `len(a) = 2`, `sum(b) = 3`, `sum(c) = 13`.',
  },
  {
    id: 'g10-tin-57',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'kiem-thu-ham-tim-lon-thu-hai',
    trapTag: 'bo-sot-ca-kiem-thu-max-o-dau-danh-sach',
    title: 'Kiểm thử ca biên cho hàm tìm giá trị lớn thứ hai',
    question:
      'Cho hàm Python tìm giá trị lớn thứ hai (nghiêm ngặt nhỏ hơn giá trị lớn nhất) trong một danh sách số nguyên `a`:\n```python\ndef second_max(a):\n    m1 = a[0]\n    m2 = a[0]\n    for x in a:\n        if x > m1:\n            m2 = m1\n            m1 = x\n        elif x > m2 and x < m1:\n            m2 = x\n    return m2\n```\nĐánh giá kết quả kiểm thử trên các bộ dữ liệu (test cases) sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Với `a = [3, 7, 5, 9, 6]`, hàm trả về kết quả đúng là `7`.',
        isCorrect: true,
        explain:
          'Đúng: Truy vết `(m1, m2)`: `(3,3) -> (7,3) -> (7,5) -> (9,7) -> (9,7)`, trả về `7`.',
      },
      {
        subId: 'b',
        statement: 'Với `a = [9, 5, 7, 2]`, hàm trả về kết quả đúng là `7`.',
        isCorrect: false,
        explain:
          'Sai: Khởi tạo `m1 = 9, m2 = 9`; với mọi phần tử tiếp theo đều nhỏ hơn `9` nên không nhánh `if/elif` nào chạy, hàm trả sai về `9`!',
      },
      {
        subId: 'c',
        statement: 'Với `a = [4, 4, 8, 8, 6]`, hàm trả về `6`.',
        isCorrect: true,
        explain:
          'Đúng: `(4,4) -> (8,4) -> (8,4) -> (8,6)` vì `6 > 4 and 6 < 8`, hàm trả về `6`.',
      },
      {
        subId: 'd',
        statement:
          'Nguyên nhân lỗi ở bộ dữ liệu (b) là do khởi tạo `m2 = a[0]`, khiến hàm thất bại mỗi khi phần tử lớn nhất nằm ngay ở đầu danh sách.',
        isCorrect: true,
        explain:
          'Đúng: Cần khởi tạo `m1 = m2 = None` (hoặc `-inf`) để xử lý đúng trường hợp phần tử lớn nhất xuất hiện ngay tại `a[0]`.',
      },
    ],
    explanation:
      'Kiểm thử phần mềm cần chọn đa dạng ca biên (như giá trị lớn nhất nằm ở đầu, ở cuối, có giá trị trùng nhau) để phát hiện lỗi khởi tạo biến.',
  },
  {
    id: 'g10-tin-58',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'slicing-pop-append-list',
    trapTag: 'quen-dich-chi-so-sau-lenh-pop',
    title: 'Truy vết biến đổi danh sách với slicing và pop()',
    question:
      'Cho đoạn chương trình Python:\n```python\na = [3, 1, 4, 1, 5, 9, 2, 6]\nb = a[1:7:2]\na.pop(2)\nb.append(a[-2])\nprint(sum(b) + a[2])\n```\nHỏi giá trị nguyên in ra màn hình là bao nhiêu?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '14',
    explanation:
      '`b = a[1:7:2]` lấy các chỉ số `1, 3, 5` nên `b = [1, 1, 9]`. Tiếp theo `a.pop(2)` xóa phần tử `4`, danh sách `a` còn `[3, 1, 1, 5, 9, 2, 6]`. Khi đó `a[-2] = 2` được thêm vào `b` thành `[1, 1, 9, 2]` (`sum(b) = 13`), và `a[2] = 1`. Kết quả: `13 + 1 = 14`.',
  },
  {
    id: 'g10-tin-59',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'ham-enumerate-va-kiem-tra-ky-tu',
    trapTag: 'quen-chi-so-enumerate-bat-dau-tu-0',
    title: 'Tính điểm chuỗi ký tự kết hợp hàm và enumerate()',
    question:
      'Cho đoạn chương trình Python:\n```python\ndef score(s):\n    res = 0\n    for i, ch in enumerate(s):\n        if ch.isdigit():\n            res += int(ch) * (i + 1)\n        elif ch.isupper():\n            res += 2\n    return res\n\nprint(score("A2b3C4"))\n```\nHỏi chương trình in ra kết quả bao nhiêu?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '44',
    explanation:
      'Duyệt `"A2b3C4"` theo `(i, ch)`: `(0,"A")` hoa `+2`; `(1,"2")` số `+2*(1+1)=4`; `(2,"b")` thường `+0`; `(3,"3")` số `+3*(3+1)=12`; `(4,"C")` hoa `+2`; `(5,"4")` số `+4*(5+1)=24`. Tổng `res = 2 + 4 + 0 + 12 + 2 + 24 = 44`.',
  },
  {
    id: 'g10-tin-60',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'truy-vet-ham-goi-long',
    trapTag: 'tinh-nham-thu-tu-cong-nguoc-khi-tra-ve',
    title: 'Truy vết hàm đệ quy đơn giản trong Python',
    question:
      'Cho hàm Python sau:\n```python\ndef f(n):\n    if n <= 1:\n        return 1\n    if n % 2 == 0:\n        return f(n // 2) + n\n    return f(n - 1) + 2\n\nprint(f(10))\n```\nHỏi chương trình in ra giá trị nguyên nào?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '19',
    explanation:
      'Truy vết theo từng lời gọi: `f(1) = 1`; `f(2) = f(1) + 2 = 3`; `f(4) = f(2) + 4 = 7`; `f(5) = f(4) + 2 = 9`; `f(10) = f(5) + 10 = 19`.',
  },

  // ============================================================================
  // CHƯƠNG 7: HƯỚNG NGHIỆP VỚI TIN HỌC (4 câu: g10-tin-61 .. g10-tin-64)
  // ============================================================================
  {
    id: 'g10-tin-61',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 7,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'nghe-thiet-ke-do-hoa',
    trapTag: 'nham-thiet-ke-do-hoa-va-quan-tri-mang',
    title: 'Công việc đặc trưng của nghề Thiết kế đồ họa',
    question:
      'Công việc nào sau đây là nhiệm vụ đặc trưng nhất của nhóm nghề **Thiết kế đồ họa máy tính**?',
    defaultPoints: 0.25,
    choices: [
      {
        key: 'A',
        content: 'Cấu hình bộ định tuyến (Router) và bảo trì đường dây cáp quang.',
      },
      {
        key: 'B',
        content: 'Cài đặt hệ điều hành máy chủ cơ sở dữ liệu cho trung tâm dữ liệu.',
      },
      {
        key: 'C',
        content: 'Lắp ráp linh kiện phần cứng bo mạch chủ trong nhà máy điện tử.',
      },
      {
        key: 'D',
        content:
          'Sáng tạo bộ nhận diện thương hiệu, áp phích, giao diện trực quan và hình ảnh 2D/3D bằng phần mềm đồ họa.',
      },
    ],
    correctChoice: 'D',
    explanation:
      'Nhóm nghề Thiết kế đồ họa máy tính tập trung vào truyền đạt thông điệp bằng hình ảnh: logo, nhận diện thương hiệu, ấn phẩm số, minh họa 2D/3D và giao diện sản phẩm số.',
  },
  {
    id: 'g10-tin-62',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 7,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'nghe-phat-trien-phan-mem',
    trapTag: 'nham-tester-va-lap-trinh-vien',
    title: 'Vai trò kiểm thử trong quy trình phát triển phần mềm',
    question:
      'Trong một đội ngũ phát triển phần mềm chuyên nghiệp, vai trò chịu trách nhiệm thiết kế bộ dữ liệu kiểm thử, chạy thử nghiệm sản phẩm nhằm phát hiện lỗi và đảm bảo chất lượng trước khi phát hành được gọi là gì?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Kiểm thử phần mềm (Software Tester / QA)' },
      { key: 'B', content: 'Kỹ thuật viên sửa chữa phần cứng' },
      { key: 'C', content: 'Chuyên viên vẽ hoạt hình 3D' },
      { key: 'D', content: 'Nhân viên bán thiết bị ngoại vi' },
    ],
    correctChoice: 'A',
    explanation:
      'Software Tester / QA (Quality Assurance) chuyên kiểm tra chức năng, hiệu năng và phát hiện lỗi so với yêu cầu nghiệp vụ trước khi phần mềm đến tay người dùng cuối.',
  },
  {
    id: 'g10-tin-63',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 7,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'ky-nang-nghe-phat-trien-phan-mem',
    trapTag: 'chi-chu-trong-ky-nang-code',
    title: 'Tầm quan trọng của kỹ năng mềm trong nghề phần mềm',
    question:
      'Bên cạnh năng lực lập trình và tư duy thuật toán, vì sao người làm nghề phát triển phần mềm hiện đại rất cần kỹ năng giao tiếp, làm việc nhóm và tự học suốt đời?',
    defaultPoints: 0.25,
    choices: [
      {
        key: 'A',
        content: 'Vì lập trình viên không cần viết mã mà chỉ cần thuyết trình bán hàng.',
      },
      {
        key: 'B',
        content:
          'Vì sản phẩm phần mềm quy mô lớn cần nhiều vai trò phối hợp ăn ý, cần nắm đúng yêu cầu khách hàng và công nghệ luôn đổi mới nhanh chóng.',
      },
      {
        key: 'C',
        content: 'Vì các ngôn ngữ lập trình chỉ thay đổi một lần duy nhất trong suốt 50 năm.',
      },
      {
        key: 'D',
        content: 'Vì mọi phần mềm hiện đại đều chỉ do đúng một cá nhân làm độc lập.',
      },
    ],
    correctChoice: 'B',
    explanation:
      'Dự án phần mềm đòi hỏi phối hợp giữa phân tích nghiệp vụ, thiết kế, lập trình, kiểm thử và khách hàng; đồng thời công cụ, thư viện và nền tảng luôn tiến hóa nhanh nên kỹ năng tự học là bắt buộc.',
  },
  {
    id: 'g10-tin-64',
    subject: 'tin-hoc',
    grade: 10,
    chapterId: 7,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'huong-nghiep-tin-hoc',
    trapTag: 'hieu-sai-quy-trinh-phat-trien-phan-mem',
    title: 'Đánh giá nhận định về hai nhóm nghề Tin học lớp 10',
    question:
      'Xét các nhận định về nhóm nghề Thiết kế đồ họa máy tính và nhóm nghề Phát triển phần mềm trong chương trình Tin học 10:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Người làm nghề thiết kế đồ họa cần kết hợp tư duy thẩm mỹ (màu sắc, bố cục, kiểu chữ) với kỹ năng sử dụng thành thạo phần mềm đồ họa.',
        isCorrect: true,
        explain:
          'Đúng: Công cụ số chỉ phát huy tối đa khi đi cùng nền tảng thẩm mỹ và khả năng truyền tải thông điệp trực quan.',
      },
      {
        subId: 'b',
        statement:
          'Phát triển phần mềm chỉ gồm duy nhất giai đoạn viết mã lệnh, không cần khảo sát yêu cầu người dùng hay bảo trì sau khi bàn giao.',
        isCorrect: false,
        explain:
          'Sai: Quy trình phát triển phần mềm gồm nhiều giai đoạn như phân tích yêu cầu, thiết kế hệ thống, lập trình, kiểm thử, triển khai và bảo trì nâng cấp.',
      },
      {
        subId: 'c',
        statement:
          'Thiết kế giao diện và trải nghiệm người dùng (UI/UX) là lĩnh vực giao thoa chặt chẽ giữa thiết kế đồ họa và phát triển phần mềm.',
        isCorrect: true,
        explain:
          'Đúng: UI/UX đòi hỏi cả mỹ thuật giao diện lẫn sự am hiểu luồng tương tác và kỹ thuật xây dựng ứng dụng.',
      },
      {
        subId: 'd',
        statement:
          'Cả hai nhóm nghề này đều cần tuân thủ đạo đức nghề nghiệp và tôn trọng bản quyền tài nguyên (phông chữ, hình ảnh, thư viện mã nguồn).',
        isCorrect: true,
        explain:
          'Đúng: Tuân thủ bản quyền và bảo mật dữ liệu khách hàng là chuẩn mực pháp lý và đạo đức bắt buộc của mọi nghề trong lĩnh vực CNTT.',
      },
    ],
    explanation:
      'Tin học 10 giới thiệu hai hướng nghề nghiệp tiêu biểu là Thiết kế đồ họa và Phát triển phần mềm, cả hai đều kết hợp chuyên môn kỹ thuật, làm việc nhóm và đạo đức nghề nghiệp.',
  },
];
