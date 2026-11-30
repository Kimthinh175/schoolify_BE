import { BloomLevel, PrismaClient, QuestionFormat, QuestionType } from '@prisma/client';

export interface Grade12ExamSeedItem {
  id: string;
  subject: 'toan-hoc' | 'tin-hoc';
  grade: 12;
  chapterId: number;
  bloomLevel: BloomLevel;
  questionFormat: QuestionFormat;
  topicTag: string;
  trapTag: string;
  title: string;
  question: string;
  defaultPoints: number;
  choices?: Array<{ key: 'A' | 'B' | 'C' | 'D'; content: string }>;
  correctChoice?: 'A' | 'B' | 'C' | 'D';
  statements?: Array<{
    subId: 'a' | 'b' | 'c' | 'd';
    statement: string;
    isCorrect: boolean;
    explain: string;
  }>;
  shortAnswerCorrect?: string;
  explanation: string;
}

/**
 * Bộ câu hỏi Lớp 12 chuẩn cấu trúc GDPT 2018 (Tốt nghiệp THPT 3 phần & Đánh giá năng lực 12).
 * Mọi đáp án và tính toán đã được kiểm chứng toán học / kỹ thuật chặt chẽ.
 */
export const GRADE12_DGNL_THPT_SEED_ITEMS: Grade12ExamSeedItem[] = [
  // =========================================================================
  // TOÁN HỌC 12 — PHẦN II: ĐÚNG / SAI (6 câu x 4 ý = 24 mệnh đề)
  // =========================================================================
  {
    id: 'g12-thpt-toan-tf-01',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 1,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Đơn điệu & Cực trị hàm số bậc ba (THPT 2025)',
    trapTag: 'Nhầm dấu y\' qua nghiệm cực trị hoặc đọc sai khoảng đồng biến',
    title: 'Khảo sát hàm số bậc ba $y = x^3 - 3x^2 + 2$',
    question: 'Cho hàm số $y = x^3 - 3x^2 + 2$ có đồ thị $(C)$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Đạo hàm của hàm số là $y\' = 3x^2 - 6x$.',
        isCorrect: true,
        explain: 'Áp dụng quy tắc đạo hàm đa thức: $y\' = 3x^2 - 6x$.',
      },
      {
        subId: 'b',
        statement: 'Hàm số nghịch biến trên khoảng $(0; 2)$.',
        isCorrect: true,
        explain: '$y\' = 3x(x - 2) < 0 \\Leftrightarrow x \\in (0; 2)$.',
      },
      {
        subId: 'c',
        statement: 'Giá trị cực đại của hàm số bằng $0$.',
        isCorrect: false,
        explain: 'Điểm cực đại là $x = 0$, khi đó $y_{\\text{CĐ}} = y(0) = 2$ (không phải $0$).',
      },
      {
        subId: 'd',
        statement: 'Đồ thị $(C)$ cắt trục tung tại điểm $M(0; 2)$.',
        isCorrect: true,
        explain: 'Thay $x = 0$ vào $y$ được $y = 2$, nên giao điểm trục tung là $M(0; 2)$.',
      },
    ],
    explanation: 'Tính $y\' = 3x^2 - 6x = 3x(x-2)$, lập bảng biến thiên suy ra a Đúng, b Đúng, c Sai ($y_{\\text{CĐ}}=2$), d Đúng.',
  },
  {
    id: 'g12-thpt-toan-tf-02',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Nguyên hàm & Tích phân xác định (THPT 2025)',
    trapTag: 'Quên trị tuyệt đối hoặc đổi dấu cận tích phân',
    title: 'Tính chất nguyên hàm và tích phân cơ bản',
    question: 'Cho hàm số $f(x) = 3x^2 - 2x + 1$ liên tục trên $\\mathbb{R}$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: '$F(x) = x^3 - x^2 + x + 5$ là một nguyên hàm của $f(x)$ trên $\\mathbb{R}$.',
        isCorrect: true,
        explain: 'Đạo hàm $F\'(x) = 3x^2 - 2x + 1 = f(x)$.',
      },
      {
        subId: 'b',
        statement: '$\\int_0^2 f(x)\\,dx = 6$.',
        isCorrect: true,
        explain: '$\\int_0^2 (3x^2 - 2x + 1)\\,dx = [x^3 - x^2 + x]_0^2 = 8 - 4 + 2 = 6$.',
      },
      {
        subId: 'c',
        statement: '$\\int_2^0 f(x)\\,dx = 6$.',
        isCorrect: false,
        explain: 'Đổi cận phải đổi dấu: $\\int_2^0 f(x)\\,dx = -\\int_0^2 f(x)\\,dx = -6$.',
      },
      {
        subId: 'd',
        statement: 'Diện tích hình phẳng giới hạn bởi $y = f(x)$, trục $Ox$ và hai đường thẳng $x = 0, x = 2$ bằng $6$.',
        isCorrect: true,
        explain: 'Vì $3x^2 - 2x + 1 = 3(x - 1/3)^2 + 2/3 > 0\\,\\forall x$, nên $S = \\int_0^2 |f(x)|\\,dx = \\int_0^2 f(x)\\,dx = 6$.',
      },
    ],
    explanation: 'a Đúng, b Đúng, c Sai (bằng $-6$), d Đúng vì $f(x) > 0$ trên toàn bộ $\\mathbb{R}$.',
  },
  {
    id: 'g12-thpt-toan-tf-03',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Mặt phẳng & Đường thẳng trong Oxyz (THPT 2025)',
    trapTag: 'Nhầm vectơ pháp tuyến với vectơ chỉ phương',
    title: 'Mặt phẳng $(P)$ và đường thẳng $d$ trong không gian $Oxyz$',
    question: 'Trong không gian $Oxyz$, cho mặt phẳng $(P): 2x - y + 2z - 6 = 0$ và điểm $A(1; 2; 3)$. Xét các khẳng định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Một vectơ pháp tuyến của $(P)$ là $\\vec{n} = (2; -1; 2)$.',
        isCorrect: true,
        explain: 'Hệ số của $x, y, z$ trong phương trình $(P)$ lần lượt là $(2; -1; 2)$.',
      },
      {
        subId: 'b',
        statement: 'Khoảng cách từ điểm $A(1; 2; 3)$ đến mặt phẳng $(P)$ bằng $2$.',
        isCorrect: false,
        explain: 'Thay $A(1;2;3)$ vào $(P)$ được $2(1) - 2 + 2(3) - 6 = 0$, nên $A \\in (P)$ và $d(A, (P)) = 0$.',
      },
      {
        subId: 'c',
        statement: 'Mặt phẳng $(P)$ cắt trục $Ox$ tại điểm có hoành độ bằng $3$.',
        isCorrect: true,
        explain: 'Cho $y=0, z=0 \\Rightarrow 2x - 6 = 0 \\Rightarrow x = 3$.',
      },
      {
        subId: 'd',
        statement: 'Đường thẳng đi qua $A$ và vuông góc với $(P)$ có vectơ chỉ phương là $\\vec{u} = (2; -1; 2)$.',
        isCorrect: true,
        explain: 'Đường thẳng vuông góc mặt phẳng nhận vectơ pháp tuyến của mặt phẳng làm vectơ chỉ phương.',
      },
    ],
    explanation: 'Thay $A(1;2;3)$ vào $(P)$ được $0$ nên $A \\in (P)$ và $d(A,(P))=0$ (ý b Sai); các ý a, c, d đều Đúng.',
  },
  {
    id: 'g12-thpt-toan-tf-04',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 6,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Xác suất có điều kiện & Bayes (THPT 2025)',
    trapTag: 'Nhầm lẫn P(A|B) và P(B|A)',
    title: 'Xác suất có điều kiện trong kiểm tra sản phẩm',
    question: 'Một nhà máy có 2 dây chuyền I và II. Dây chuyền I sản xuất 60% sản phẩm với tỷ lệ phế phẩm 2%. Dây chuyền II sản xuất 40% sản phẩm với tỷ lệ phế phẩm 5%. Lấy ngẫu nhiên 1 sản phẩm. Xét tính đúng sai:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Xác suất sản phẩm lấy ra thuộc dây chuyền I là $0,6$.',
        isCorrect: true,
        explain: 'Theo giả thiết $P(I) = 60\\% = 0,6$.',
      },
      {
        subId: 'b',
        statement: 'Xác suất sản phẩm vừa thuộc dây chuyền I vừa là phế phẩm bằng $0,012$.',
        isCorrect: true,
        explain: '$P(H \\cap I) = P(I) \\cdot P(H|I) = 0,6 \\cdot 0,02 = 0,012$.',
      },
      {
        subId: 'c',
        statement: 'Xác suất toàn phần để sản phẩm lấy ra là phế phẩm bằng $0,032$.',
        isCorrect: true,
        explain: '$P(H) = 0,6 \\cdot 0,02 + 0,4 \\cdot 0,05 = 0,012 + 0,020 = 0,032$.',
      },
      {
        subId: 'd',
        statement: 'Biết sản phẩm lấy ra là phế phẩm, xác suất nó thuộc dây chuyền II nhỏ hơn $0,5$.',
        isCorrect: false,
        explain: '$P(II|H) = \\frac{0,020}{0,032} = 0,625 > 0,5$.',
      },
    ],
    explanation: 'Công thức xác suất toàn phần cho $P(H)=0,032$; theo công thức Bayes, $P(II|H) = 0,020/0,032 = 0,625 > 0,5$ nên d Sai.',
  },
  {
    id: 'g12-thpt-toan-tf-05',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 3,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Mẫu số liệu ghép nhóm (THPT 2025)',
    trapTag: 'Nhầm giá trị đại diện nhóm hoặc độ dài khoảng',
    title: 'Các số đặc trưng đo mức độ phân tán mẫu số liệu ghép nhóm',
    question: 'Khảo sát thời gian tự học (phút/ngày) của 40 học sinh thu được bảng ghép nhóm: $[20;40): 8$ bạn; $[40;60): 16$ bạn; $[60;80): 12$ bạn; $[80;100): 4$ bạn. Xét các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Cỡ mẫu là $n = 40$.',
        isCorrect: true,
        explain: 'Tổng tần số $8 + 16 + 12 + 4 = 40$.',
      },
      {
        subId: 'b',
        statement: 'Khoảng biến thiên của mẫu số liệu ghép nhóm là $R = 80$.',
        isCorrect: true,
        explain: '$R = 100 - 20 = 80$.',
      },
      {
        subId: 'c',
        statement: 'Giá trị đại diện của nhóm $[40; 60)$ là $50$.',
        isCorrect: true,
        explain: '$\\frac{40 + 60}{2} = 50$.',
      },
      {
        subId: 'd',
        statement: 'Nhóm chứa mốt là nhóm $[60; 80)$.',
        isCorrect: false,
        explain: 'Nhóm có tần số lớn nhất ($16$) là nhóm $[40; 60)$, không phải $[60; 80)$.',
      },
    ],
    explanation: 'a, b, c Đúng; d Sai vì tần số lớn nhất thuộc nhóm $[40; 60)$ ($16$ học sinh).',
  },
  {
    id: 'g12-thpt-toan-tf-06',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 8,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Mặt cầu & Vectơ Oxyz (THPT 2025)',
    trapTag: 'Quên đổi dấu tọa độ tâm mặt cầu',
    title: 'Phương trình mặt cầu trong không gian $Oxyz$',
    question: 'Trong không gian $Oxyz$, cho mặt cầu $(S): (x - 1)^2 + (y + 2)^2 + (z - 3)^2 = 16$. Xét các khẳng định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Mặt cầu $(S)$ có tâm $I(1; -2; 3)$.',
        isCorrect: true,
        explain: 'Đọc từ $(x-a)^2 + (y-b)^2 + (z-c)^2 = R^2$ được $I(1; -2; 3)$.',
      },
      {
        subId: 'b',
        statement: 'Bán kính của mặt cầu $(S)$ là $R = 16$.',
        isCorrect: false,
        explain: '$R^2 = 16 \\Rightarrow R = 4$.',
      },
      {
        subId: 'c',
        statement: 'Điểm $O(0; 0; 0)$ nằm bên trong mặt cầu $(S)$.',
        isCorrect: true,
        explain: '$OI = \\sqrt{1^2 + (-2)^2 + 3^2} = \\sqrt{14} < 4 = R$.',
      },
      {
        subId: 'd',
        statement: 'Mặt phẳng $(P): x = 5$ tiếp xúc với mặt cầu $(S)$.',
        isCorrect: true,
        explain: 'Khoảng cách $d(I, (P)) = |1 - 5| = 4 = R$, nên $(P)$ tiếp xúc với $(S)$.',
      },
    ],
    explanation: 'a, c, d Đúng; b Sai vì $R = \\sqrt{16} = 4$.',
  },

  // =========================================================================
  // TOÁN HỌC 12 — PHẦN III: TRẢ LỜI NGẮN (8 câu điền số)
  // =========================================================================
  {
    id: 'g12-thpt-toan-sa-01',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'GTLN - GTNN thực tế (THPT 2025 & ĐGNL 12)',
    trapTag: 'Quên kiểm tra điều kiện biên của biến kích thước',
    title: 'Tối ưu lợi nhuận sản xuất hàng hóa',
    question: 'Một xưởng sản xuất $x$ chiếc áo mỗi ngày ($1 \\le x \\le 100$) với lợi nhuận $L(x) = -x^2 + 80x - 600$ (nghìn đồng). Hỏi xưởng cần sản xuất bao nhiêu chiếc áo mỗi ngày để lợi nhuận thu được đạt lớn nhất?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '40',
    explanation: '$L\'(x) = -2x + 80 = 0 \\Leftrightarrow x = 40 \\in [1; 100]$. Vì hệ số bậc hai âm, $L(x)$ đạt GTLN tại $x = 40$.',
  },
  {
    id: 'g12-thpt-toan-sa-02',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 4,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Tích phân & Ứng dụng diện tích (THPT 2025)',
    trapTag: 'Tính nhầm cận trên và cận dưới',
    title: 'Tính tích phân hàm bậc hai trên $[0; 3]$',
    question: 'Tính giá trị của tích phân $I = \\int_0^3 (3x^2 - 4x + 2)\\,dx$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '15',
    explanation: '$I = [x^3 - 2x^2 + 2x]_0^3 = (27 - 18 + 6) - 0 = 15$.',
  },
  {
    id: 'g12-thpt-toan-sa-03',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 2,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Độ dài vectơ & Tọa độ không gian Oxyz',
    trapTag: 'Sai dấu khi tính tọa độ vectơ $\\overrightarrow{AB} = B - A$',
    title: 'Tính độ dài đoạn thẳng $AB$ trong $Oxyz$',
    question: 'Trong không gian $Oxyz$, cho hai điểm $A(1; -2; 4)$ và $B(4; 2; 4)$. Tính độ dài đoạn thẳng $AB$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '5',
    explanation: '$\\overrightarrow{AB} = (3; 4; 0) \\Rightarrow AB = \\sqrt{3^2 + 4^2 + 0^2} = \\sqrt{25} = 5$.',
  },
  {
    id: 'g12-thpt-toan-sa-04',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 3,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Khoảng biến thiên & Mẫu số liệu ghép nhóm (ĐGNL 12)',
    trapTag: 'Trừ nhầm tần số thay vì đầu mút giá trị',
    title: 'Tìm khoảng biến thiên của bảng thời gian chờ khám bệnh',
    question: 'Thời gian chờ (phút) của 50 bệnh nhân tại phòng khám được ghép thành 5 nhóm đều nhau: $[0;5)$, $[5;10)$, $[10;15)$, $[15;20)$, $[20;25)$. Tính khoảng biến thiên của mẫu số liệu ghép nhóm đó.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '25',
    explanation: 'Khoảng biến thiên $R = u_{\\max} - u_{\\min} = 25 - 0 = 25$.',
  },
  {
    id: 'g12-thpt-toan-sa-05',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Xác suất có điều kiện (THPT 2025 & ĐGNL 12)',
    trapTag: 'Chia nhầm mẫu không gian thu gọn',
    title: 'Tính xác suất có điều kiện trong lớp học',
    question: 'Một lớp có 40 học sinh, trong đó 24 bạn thích Toán, 20 bạn thích Tin học và 8 bạn thích cả hai môn. Chọn ngẫu nhiên 1 học sinh biết rằng bạn đó thích Toán. Gọi $p$ là xác suất học sinh đó thích Tin học, tính giá trị $30p$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '10',
    explanation: '$P(\\text{Tin}|\\text{Toán}) = \\frac{8}{24} = \\frac{1}{3} \\Rightarrow 30 \\cdot \\frac{1}{3} = 10$.',
  },
  {
    id: 'g12-thpt-toan-sa-06',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Khoảng cách từ điểm đến mặt phẳng Oxyz',
    trapTag: 'Quên trị tuyệt đối tử số hoặc chia sai chuẩn pháp tuyến',
    title: 'Khoảng cách từ điểm đến mặt phẳng trong $Oxyz$',
    question: 'Trong không gian $Oxyz$, tính khoảng cách từ điểm $M(2; -1; 3)$ đến mặt phẳng $(P): 2x - 2y + z + 9 = 0$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '6',
    explanation: '$d(M,(P)) = \\frac{|2(2) - 2(-1) + 3 + 9|}{\\sqrt{2^2 + (-2)^2 + 1^2}} = \\frac{|4 + 2 + 3 + 9|}{\\sqrt{9}} = \\frac{18}{3} = 6$.',
  },
  {
    id: 'g12-thpt-toan-sa-07',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Tiệm cận & Đồ thị hàm phân thức (ĐGNL 12)',
    trapTag: 'Quên loại nghiệm làm tử bằng 0 khi xét tiệm cận đứng',
    title: 'Tổng số đường tiệm cận của đồ thị hàm số',
    question: 'Đồ thị hàm số $y = \\frac{x + 1}{x^2 - 4}$ có tổng cộng bao nhiêu đường tiệm cận đứng và tiệm cận ngang?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '3',
    explanation: 'Tử và mẫu không có nghiệm chung ($x=-1$ không làm $x^2-4=0$), nên có 2 TCĐ $x=2, x=-2$ và 1 TCN $y=0$. Tổng cộng $3$ tiệm cận.',
  },
  {
    id: 'g12-thpt-toan-sa-08',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 7,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Tích vô hướng hai vectơ trong Oxyz',
    trapTag: 'Tính tích vô hướng thành tổng bình phương',
    title: 'Tính tích vô hướng hai vectơ trong $Oxyz$',
    question: 'Trong không gian $Oxyz$, cho $\\vec{a} = (3; -2; 5)$ và $\\vec{b} = (4; 1; 2)$. Tính tích vô hướng $\\vec{a} \\cdot \\vec{b}$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '20',
    explanation: '$\\vec{a} \\cdot \\vec{b} = 3\\cdot 4 + (-2)\\cdot 1 + 5\\cdot 2 = 12 - 2 + 10 = 20$.',
  },

  // =========================================================================
  // TOÁN HỌC 12 — ĐGNL & TỔNG ÔN TRẮC NGHIỆM 4 LỰA CHỌN
  // =========================================================================
  {
    id: 'g12-dgnl-toan-mc-01',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Bài toán thực tế & Tư duy định lượng (ĐGNL 12)',
    trapTag: 'Nhầm đơn vị giờ và phút khi lấy đạo hàm vận tốc',
    title: 'ĐGNL 12: Vận tốc tức thời từ phương trình chuyển động',
    question: 'Một chất điểm chuyển động theo quy luật $s(t) = -\\frac{1}{3}t^3 + 6t^2$ ($t$ tính bằng giây, $s$ tính bằng mét). Vận tốc tức thời của chất điểm đạt giá trị lớn nhất tại thời điểm $t$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$t = 4\\text{ s}$' },
      { key: 'B', content: '$t = 6\\text{ s}$' },
      { key: 'C', content: '$t = 12\\text{ s}$' },
      { key: 'D', content: '$t = 3\\text{ s}$' },
    ],
    correctChoice: 'B',
    explanation: '$v(t) = s\'(t) = -t^2 + 12t = -(t-6)^2 + 36$. Do đó $v(t)$ đạt GTLN bằng $36\\text{ m/s}$ tại $t = 6\\text{ s}$.',
  },
  {
    id: 'g12-dgnl-toan-mc-02',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Xác suất Bayes trong thực tế y tế (ĐGNL 12)',
    trapTag: 'Cộng xác suất dương tính giả nhầm mẫu số',
    title: 'ĐGNL 12: Suy luận xác suất Bayes xét nghiệm nhanh',
    question: 'Trong một cộng đồng có $1\\%$ người nhiễm một loại vi-rút. Một bộ test cho kết quả dương tính đúng $95\\%$ với người nhiễm và dương tính giả $4\\%$ với người không nhiễm. Chọn ngẫu nhiên một người đi test, xác suất người đó có kết quả dương tính là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$0,0491$' },
      { key: 'B', content: '$0,0500$' },
      { key: 'C', content: '$0,0095$' },
      { key: 'D', content: '$0,0396$' },
    ],
    correctChoice: 'A',
    explanation: '$P(+) = 0,01 \\cdot 0,95 + 0,99 \\cdot 0,04 = 0,0095 + 0,0396 = 0,0491$.',
  },
  {
    id: 'g12-dgnl-toan-mc-03',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 4,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Thể tích vật thể tròn xoay (ĐGNL 12 & THPT 2025)',
    trapTag: 'Quên hệ số \\pi hoặc quên bình phương f(x)',
    title: 'Thể tích khối tròn xoay quanh trục $Ox$',
    question: 'Cho hình phẳng $(H)$ giới hạn bởi đường cong $y = \\sqrt{x}$, trục $Ox$ và hai đường thẳng $x = 1, x = 4$. Quay $(H)$ quanh trục $Ox$ thu được khối tròn xoay có thể tích bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\frac{15\\pi}{2}$' },
      { key: 'B', content: '$\\frac{14\\pi}{3}$' },
      { key: 'C', content: '$\\frac{15}{2}$' },
      { key: 'D', content: '$8\\pi$' },
    ],
    correctChoice: 'A',
    explanation: '$V = \\pi \\int_1^4 (\\sqrt{x})^2\\,dx = \\pi \\left[\\frac{x^2}{2}\\right]_1^4 = \\pi\\left(8 - \\frac{1}{2}\\right) = \\frac{15\\pi}{2}$.',
  },
  {
    id: 'g12-dgnl-toan-mc-04',
    subject: 'toan-hoc',
    grade: 12,
    chapterId: 3,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Độ lệch chuẩn & Phương sai mẫu ghép nhóm (ĐGNL 12)',
    trapTag: 'Nhầm lẫn giữa phương sai s^2 và độ lệch chuẩn s',
    title: 'Ý nghĩa độ lệch chuẩn khi so sánh hai dây chuyền',
    question: 'Hai máy đóng gói A và B có cùng khối lượng trung bình $500\\text{ g}$. Máy A có độ lệch chuẩn $s_A = 1,2\\text{ g}$, máy B có độ lệch chuẩn $s_B = 3,5\\text{ g}$. Kết luận nào sau đây hợp lý nhất?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Máy A hoạt động ổn định, khối lượng đồng đều hơn máy B.' },
      { key: 'B', content: 'Máy B hoạt động ổn định, đồng đều hơn máy A.' },
      { key: 'C', content: 'Máy A đóng được nhiều gói nặng hơn máy B.' },
      { key: 'D', content: 'Hai máy có độ đồng đều giống nhau vì cùng trung bình $500\\text{ g}$.' },
    ],
    correctChoice: 'A',
    explanation: 'Độ lệch chuẩn nhỏ hơn ($1,2 < 3,5$) chứng tỏ mức độ phân tán quanh trung bình ít hơn, tức máy A đồng đều hơn.',
  },

  // =========================================================================
  // TIN HỌC 12 — PHẦN II: ĐÚNG / SAI (6 câu x 4 ý chuẩn 2025: Phần chung + CS/ICT)
  // =========================================================================
  {
    id: 'g12-thpt-tin-tf-01',
    subject: 'tin-hoc',
    grade: 12,
    chapterId: 1,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Trí tuệ nhân tạo AI & Đạo đức số (Tin THPT 2025)',
    trapTag: 'Đồng nhất AI tạo sinh với tư duy có ý thức hoàn toàn của con người',
    title: 'Phần chung: Khái niệm, ứng dụng và rủi ro của Trí tuệ nhân tạo (AI)',
    question: 'Khi thảo luận về ứng dụng Trí tuệ nhân tạo (AI) trong giáo dục và đời sống, xét các phát biểu sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'AI có khả năng học từ dữ liệu (Machine Learning) để nhận dạng giọng nói, hình ảnh và gợi ý nội dung học tập cá nhân hóa.',
        isCorrect: true,
        explain: 'Đây là năng lực cốt lõi của AI dựa trên học máy và xử lý dữ liệu lớn.',
      },
      {
        subId: 'b',
        statement: 'Mọi thông tin do mô hình AI tạo sinh (như chatbot) xuất ra đều chính xác 100%, không cần kiểm chứng lại.',
        isCorrect: false,
        explain: 'AI có thể gặp hiện tượng ảo giác (hallucination), luôn cần con người kiểm chứng nguồn dữ liệu.',
      },
      {
        subId: 'c',
        statement: 'Việc sử dụng AI để giả mạo khuôn mặt, giọng nói (Deepfake) nhằm lừa đảo vi phạm pháp luật và đạo đức môi trường số.',
        isCorrect: true,
        explain: 'Deepfake lừa đảo xâm phạm quyền riêng tư, an toàn thông tin và vi phạm Luật An ninh mạng.',
      },
      {
        subId: 'd',
        statement: 'Phiên bản thử nghiệm Turing đánh giá khả năng máy thể hiện hành vi thông minh khó phân biệt với con người qua hội thoại văn bản.',
        isCorrect: true,
        explain: 'Đúng theo định nghĩa kinh điển của Alan Turing (Turing Test).',
      },
    ],
    explanation: 'a, c, d Đúng; b Sai vì kết quả AI tạo sinh có thể sai lệch và cần được kiểm chứng.',
  },
  {
    id: 'g12-thpt-tin-tf-02',
    subject: 'tin-hoc',
    grade: 12,
    chapterId: 2,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Mạng máy tính, Giao thức TCP/IP & Thiết bị mạng (Tin THPT 2025)',
    trapTag: 'Nhầm chức năng của Switch (nội bộ LAN) và Router (định tuyến liên mạng)',
    title: 'Phần chung: Thiết bị mạng và giao thức truyền thông TCP/IP',
    question: 'Một trường THPT xây dựng hệ thống mạng LAN kết nối Internet qua Router cho các phòng máy tính. Xét tính đúng sai:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Thiết bị Switch dùng để kết nối các máy tính trong cùng một mạng LAN và chuyển tiếp khung dữ liệu dựa trên địa chỉ MAC.',
        isCorrect: true,
        explain: 'Switch hoạt động ở tầng liên kết dữ liệu, định hướng khung dựa theo bảng địa chỉ MAC.',
      },
      {
        subId: 'b',
        statement: 'Thiết bị Router có chức năng tìm đường (định tuyến) gói tin IP giữa mạng LAN nội bộ và mạng Internet bên ngoài.',
        isCorrect: true,
        explain: 'Router kết nối các mạng khác nhau và định tuyến theo địa chỉ IP.',
      },
      {
        subId: 'c',
        statement: 'Địa chỉ IPv4 được biểu diễn bằng 4 nhóm số thập phân, mỗi nhóm có giá trị từ 0 đến 999.',
        isCorrect: false,
        explain: 'Mỗi octet IPv4 gồm 8 bit nên giá trị hợp lệ chỉ từ 0 đến 255.',
      },
      {
        subId: 'd',
        statement: 'Giao thức TCP đảm bảo truyền dữ liệu tin cậy, đúng thứ tự và kiểm tra lỗi gói tin trước khi giao cho ứng dụng.',
        isCorrect: true,
        explain: 'TCP là giao thức hướng kết nối có cơ chế bắt tay, xác nhận và truyền lại gói lỗi.',
      },
    ],
    explanation: 'a, b, d Đúng; c Sai vì mỗi octet IPv4 chỉ nhận giá trị $0\\text{--}255$.',
  },
  {
    id: 'g12-thpt-tin-tf-03',
    subject: 'tin-hoc',
    grade: 12,
    chapterId: 4,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Thiết kế trang web với HTML5 (Tin THPT 2025)',
    trapTag: 'Nhầm vai trò thuộc tính href của <a> và src của <img>',
    title: 'Phần chung: Ngôn ngữ đánh dấu siêu văn bản HTML',
    question: 'Cho đoạn mã HTML khai báo phần tử liên kết và biểu mẫu đơn giản: `<a href="https://schoolify.top">Học tập</a>` và `<input type="password" name="pwd">`. Xét các nhận định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Thẻ `<a>` dùng để tạo siêu liên kết, còn thuộc tính `href` chỉ định địa chỉ URL đích khi người dùng nhấp chuột.',
        isCorrect: true,
        explain: 'Đúng chuẩn cú pháp tạo liên kết HTML.',
      },
      {
        subId: 'b',
        statement: 'Trong phần tử `<input type="password">`, các ký tự người dùng gõ sẽ được ẩn bằng dấu chấm hoặc dấu sao trên giao diện.',
        isCorrect: true,
        explain: 'Kiểu `password` tự động che ký tự nhập mật khẩu.',
      },
      {
        subId: 'c',
        statement: 'Thẻ `<h1>` biểu diễn tiêu đề có kích thước chữ mặc định nhỏ nhất trong bộ thẻ `<h1>` đến `<h6>`.',
        isCorrect: false,
        explain: '`<h1>` là tiêu đề cấp cao nhất (lớn nhất), nhỏ nhất là `<h6>`.',
      },
      {
        subId: 'd',
        statement: 'Để tạo bảng dữ liệu trong HTML, ta dùng cặp thẻ `<table>` kết hợp với các hàng `<tr>` và ô dữ liệu `<td>` hoặc `<th>`.',
        isCorrect: true,
        explain: 'Đúng cấu trúc bảng HTML chuẩn.',
      },
    ],
    explanation: 'a, b, d Đúng; c Sai vì `<h1>` lớn hơn `<h6>`.',
  },
  {
    id: 'g12-thpt-tin-tf-04',
    subject: 'tin-hoc',
    grade: 12,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Định dạng CSS & Box Model (Tin THPT 2025)',
    trapTag: 'Nhầm lẫn selector class (.) và id (#), hoặc tính sai độ ưu tiên',
    title: 'Phần chung: Bộ chọn CSS và mô hình hộp Box Model',
    question: 'Cho quy tắc CSS: `#hero { color: navy; } .card { color: teal; padding: 16px; margin: 8px; } p { color: black; }`. Xét các phát biểu:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Bộ chọn `.card` áp dụng cho mọi phần tử HTML có thuộc tính `class="card"`.',
        isCorrect: true,
        explain: 'Dấu chấm `.` đại diện cho class selector trong CSS.',
      },
      {
        subId: 'b',
        statement: 'Nếu một đoạn văn `<p id="hero" class="card">` vừa khớp `p`, `.card` và `#hero`, chữ sẽ có màu `navy`.',
        isCorrect: true,
        explain: 'Độ ưu tiên ID selector (`#hero`) cao hơn Class (`.card`) và Type (`p`).',
      },
      {
        subId: 'c',
        statement: 'Thuộc tính `padding: 16px` tạo khoảng trống bên ngoài đường viền (`border`) của hộp phần tử.',
        isCorrect: false,
        explain: '`padding` là vùng đệm bên trong border (giữa content và border); bên ngoài border là `margin`.',
      },
      {
        subId: 'd',
        statement: 'Có thể liên kết tệp CSS ngoài vào trang HTML bằng thẻ `<link rel="stylesheet" href="style.css">`.',
        isCorrect: true,
        explain: 'Đây là cách dùng external stylesheet chuẩn.',
      },
    ],
    explanation: 'a, b, d Đúng; c Sai do nhầm `padding` với `margin`.',
  },
  {
    id: 'g12-thpt-tin-tf-05',
    subject: 'tin-hoc',
    grade: 12,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Định hướng Tin học ứng dụng (ICT) — SQL Quan hệ (Tin THPT 2025)',
    trapTag: 'Nhầm điều kiện WHERE (trước nhóm) và khóa chính/khóa ngoại',
    title: 'Định hướng ICT: Truy vấn cơ sở dữ liệu quan hệ SQL',
    question: 'Cho bảng `HOCSINH(MaHS, HoTen, Lop, DiemTB)` với `MaHS` là khóa chính. Xét câu lệnh `SELECT HoTen, DiemTB FROM HOCSINH WHERE Lop = \'12A1\' ORDER BY DiemTB DESC;`:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Khóa chính `MaHS` giúp phân biệt duy nhất mỗi bản ghi học sinh và không được phép để giá trị `NULL`.',
        isCorrect: true,
        explain: 'Ràng buộc PRIMARY KEY yêu cầu duy nhất (UNIQUE) và không rỗng (NOT NULL).',
      },
      {
        subId: 'b',
        statement: 'Câu truy vấn trên lọc danh sách học sinh lớp `12A1` và sắp xếp theo điểm trung bình giảm dần.',
        isCorrect: true,
        explain: '`WHERE Lop = \'12A1\'` lọc lớp; `ORDER BY DiemTB DESC` sắp xếp giảm dần.',
      },
      {
        subId: 'c',
        statement: 'Kết quả trả về của câu truy vấn sẽ hiển thị tất cả các cột của bảng `HOCSINH` bao gồm cả `MaHS` và `Lop`.',
        isCorrect: false,
        explain: 'Mệnh đề `SELECT HoTen, DiemTB` chỉ chọn đúng 2 cột `HoTen` và `DiemTB`.',
      },
      {
        subId: 'd',
        statement: 'Để thêm mới một học sinh vào bảng `HOCSINH`, ta sử dụng câu lệnh `INSERT INTO`.',
        isCorrect: true,
        explain: 'DDL dùng `CREATE/ALTER`, còn DML chèn bản ghi dùng `INSERT INTO`.',
      },
    ],
    explanation: 'a, b, d Đúng; c Sai vì SELECT chỉ liệt kê 2 cột.',
  },
  {
    id: 'g12-thpt-tin-tf-06',
    subject: 'tin-hoc',
    grade: 12,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Định hướng Khoa học máy tính (CS) — Độ phức tạp & Giải thuật (Tin THPT 2025)',
    trapTag: 'Nhầm điều kiện mảng chưa sắp xếp khi áp dụng Tìm kiếm nhị phân',
    title: 'Định hướng CS: Phân tích thuật toán tìm kiếm & đệ quy',
    question: 'Xét hai thuật toán Tìm kiếm tuần tự (Linear Search) và Tìm kiếm nhị phân (Binary Search) trên mảng $A$ gồm $N$ số nguyên:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Tìm kiếm nhị phân chỉ cho kết quả đúng khi mảng $A$ đã được sắp xếp theo thứ tự (tăng dần hoặc giảm dần).',
        isCorrect: true,
        explain: 'Binary Search dựa vào tính đơn điệu của mảng đã sắp xếp để loại bỏ một nửa khoảng tìm kiếm.',
      },
      {
        subId: 'b',
        statement: 'Độ phức tạp thời gian trường hợp xấu nhất của Tìm kiếm nhị phân là $O(\\log_2 N)$.',
        isCorrect: true,
        explain: 'Mỗi bước giảm một nửa kích thước vùng tìm kiếm nên tốn tối đa $\\lceil \\log_2 N \\rceil$ bước.',
      },
      {
        subId: 'c',
        statement: 'Tìm kiếm tuần tự có độ phức tạp thời gian trường hợp xấu nhất là $O(1)$.',
        isCorrect: false,
        explain: 'Trường hợp xấu nhất (phần tử ở cuối hoặc không tồn tại) phải duyệt cả $N$ phần tử nên là $O(N)$.',
      },
      {
        subId: 'd',
        statement: 'Thuật toán sắp xếp chọn (Selection Sort) và sắp xếp chèn (Insertion Sort) đều có độ phức tạp trung bình $O(N^2)$.',
        isCorrect: true,
        explain: 'Cả hai dùng 2 vòng lặp lồng nhau với độ phức tạp $O(N^2)$.',
      },
    ],
    explanation: 'a, b, d Đúng; c Sai vì trường hợp xấu nhất của Linear Search là $O(N)$.',
  },

  // =========================================================================
  // TIN HỌC 12 — ĐGNL TƯ DUY LOGIC & THUẬT TOÁN (SINGLE_CHOICE)
  // =========================================================================
  {
    id: 'g12-dgnl-tin-mc-01',
    subject: 'tin-hoc',
    grade: 12,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Tư duy thuật toán & Mảng Python (ĐGNL 12)',
    trapTag: 'Chạy sai chỉ số vòng lặp cuối hoặc quên biến tích lũy',
    title: 'ĐGNL Tin 12: Đọc hiểu kết quả đoạn mã Python',
    question: 'Cho đoạn mã Python:\n```python\na = [2, 5, 8, 3, 6]\ns = 0\nfor x in a:\n    if x % 2 == 0:\n        s += x\nprint(s)\n```\nGiá trị được in ra màn hình là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$16$' },
      { key: 'B', content: '$8$' },
      { key: 'C', content: '$24$' },
      { key: 'D', content: '$14$' },
    ],
    correctChoice: 'A',
    explanation: 'Các số chẵn trong danh sách là $2, 8, 6 \\Rightarrow s = 2 + 8 + 6 = 16$.',
  },
  {
    id: 'g12-dgnl-tin-mc-02',
    subject: 'tin-hoc',
    grade: 12,
    chapterId: 2,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'An toàn & Giao thức mạng Internet (ĐGNL 12)',
    trapTag: 'Nhầm HTTPS với HTTP về cơ chế mã hóa TLS',
    title: 'ĐGNL Tin 12: Bảo mật truyền dữ liệu web với HTTPS',
    question: 'Giao thức nào giúp mã hóa dữ liệu trao đổi giữa trình duyệt của học sinh và máy chủ website để chống nghe lén trên đường truyền mạng?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'HTTPS (HTTP over TLS/SSL)' },
      { key: 'B', content: 'FTP không mã hóa' },
      { key: 'C', content: 'Telnet' },
      { key: 'D', content: 'DHCP' },
    ],
    correctChoice: 'A',
    explanation: 'HTTPS sử dụng lớp bảo mật TLS/SSL để mã hóa và xác thực gói tin truyền trên web.',
  },
  {
    id: 'g12-dgnl-tin-mc-03',
    subject: 'tin-hoc',
    grade: 12,
    chapterId: 5,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'CSS Box Model & Bố cục trang web (ĐGNL 12)',
    trapTag: 'Cộng thiếu hai phía trái + phải của padding và border',
    title: 'ĐGNL Tin 12: Tính chiều rộng thực tế theo Box Model mặc định',
    question: 'Với thuộc tính CSS mặc định `box-sizing: content-box`, một thẻ `<div>` có `width: 200px; padding: 10px; border: 2px solid #000;`. Tổng chiều rộng chiếm chỗ phần hộp (content + padding + border) của phần tử này là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$224\\text{px}$' },
      { key: 'B', content: '$212\\text{px}$' },
      { key: 'C', content: '$200\\text{px}$' },
      { key: 'D', content: '$220\\text{px}$' },
    ],
    correctChoice: 'A',
    explanation: 'Tổng chiều rộng $= 200 + 2\\times 10 + 2\\times 2 = 224\\text{px}$.',
  },
  {
    id: 'g12-dgnl-tin-mc-04',
    subject: 'tin-hoc',
    grade: 12,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Tư duy đệ quy Python (ĐGNL 12)',
    trapTag: 'Thiếu điều kiện dừng hoặc tính nhầm nhánh đệ quy',
    title: 'ĐGNL Tin 12: Truy vết hàm đệ quy',
    question: 'Cho hàm Python:\n```python\ndef f(n):\n    if n <= 1:\n        return 1\n    return n + f(n - 2)\n```\nGiá trị trả về của `f(5)` là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$9$' },
      { key: 'B', content: '$15$' },
      { key: 'C', content: '$8$' },
      { key: 'D', content: '$6$' },
    ],
    correctChoice: 'A',
    explanation: '$f(5) = 5 + f(3) = 5 + (3 + f(1)) = 5 + 3 + 1 = 9$.',
  },
];

/**
 * Đảm bảo cơ sở dữ liệu luôn có tối thiểu các câu hỏi chuẩn Grade 12 (Đúng/Sai, Trả lời ngắn, ĐGNL 12)
 * cho Toán 12 & Tin 12 để mọi môi trường (local/CI/production) đều sinh được đề Tốt nghiệp 2025 & ĐGNL 12 ngay.
 * Chạy idempotent bằng upsert theo id cố định.
 */
export async function ensureGrade12DgnlThptBankSeeded(prisma: PrismaClient): Promise<number> {
  if (!prisma?.question || typeof prisma.question.count !== 'function') {
    return 0;
  }

  const [tfMathCount, saMathCount, tfTinCount, latestSeedMarker] = await Promise.all([
    prisma.question.count({
      where: { subject: 'toan-hoc', grade: 12, question_format: QuestionFormat.TRUE_FALSE },
    }),
    prisma.question.count({
      where: { subject: 'toan-hoc', grade: 12, question_format: QuestionFormat.SHORT_ANSWER },
    }),
    prisma.question.count({
      where: { subject: 'tin-hoc', grade: 12, question_format: QuestionFormat.TRUE_FALSE },
    }),
    typeof prisma.question.findUnique === 'function'
      ? prisma.question.findUnique({ where: { id: 'g12-dgnl-tin-mc-04' }, select: { id: true } })
      : Promise.resolve({ id: 'skip' }),
  ]);

  if (tfMathCount >= 6 && saMathCount >= 8 && tfTinCount >= 6 && latestSeedMarker) {
    return 0;
  }

  let upserted = 0;
  for (const item of GRADE12_DGNL_THPT_SEED_ITEMS) {
    const qType =
      item.questionFormat === QuestionFormat.TRUE_FALSE
        ? QuestionType.TRUE_FALSE
        : item.questionFormat === QuestionFormat.SHORT_ANSWER
          ? QuestionType.SINGLE_CHOICE
          : QuestionType.MULTIPLE_CHOICE;

    const cognitiveTag =
      item.bloomLevel === BloomLevel.NHAN_BIET
        ? 'Nhận biết'
        : item.bloomLevel === BloomLevel.VAN_DUNG
          ? 'Vận dụng'
          : item.bloomLevel === BloomLevel.VAN_DUNG_CAO
            ? 'Vận dụng cao'
            : 'Thông hiểu';

    await prisma.question.upsert({
      where: { id: item.id },
      update: {
        subject: item.subject,
        grade: item.grade,
        chapter_id: item.chapterId,
        bloom_level: item.bloomLevel,
        question_format: item.questionFormat,
        type: qType,
        topic_tag: item.topicTag,
        cognitive_tag: cognitiveTag,
        trap_tag: item.trapTag,
        title: item.title,
        question: item.question,
        default_points: item.defaultPoints,
        answer: item.shortAnswerCorrect ?? item.correctChoice ?? null,
        explanation: item.explanation,
      },
      create: {
        id: item.id,
        subject: item.subject,
        grade: item.grade,
        chapter_id: item.chapterId,
        bloom_level: item.bloomLevel,
        question_format: item.questionFormat,
        type: qType,
        topic_tag: item.topicTag,
        cognitive_tag: cognitiveTag,
        trap_tag: item.trapTag,
        title: item.title,
        question: item.question,
        default_points: item.defaultPoints,
        answer: item.shortAnswerCorrect ?? item.correctChoice ?? null,
        explanation: item.explanation,
      },
    });

    await prisma.answer.deleteMany({ where: { question_id: item.id } });

    if (item.questionFormat === QuestionFormat.SINGLE_CHOICE && item.choices) {
      for (const c of item.choices) {
        await prisma.answer.create({
          data: {
            question_id: item.id,
            sub_label: c.key,
            content: c.content,
            is_answer: c.key === item.correctChoice,
          },
        });
      }
    } else if (item.questionFormat === QuestionFormat.TRUE_FALSE && item.statements) {
      for (const st of item.statements) {
        await prisma.answer.create({
          data: {
            question_id: item.id,
            sub_label: st.subId,
            content: st.statement,
            is_answer: st.isCorrect,
            explain: st.explain,
          },
        });
      }
    }

    upserted++;
  }

  return upserted;
}
