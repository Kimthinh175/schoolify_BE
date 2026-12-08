import { BloomLevel, QuestionFormat } from '@prisma/client';
import { ExamBankSeedItem } from './grade-seed.types';

export const GRADE10_TOAN_SEED_ITEMS: ExamBankSeedItem[] = [
  // ============================================================================
  // TRACK 1: TOÁN ĐẠI SỐ & THỐNG KÊ - XÁC SUẤT (TOAN_SO) — 32 CÂU
  // Chương HK1: 1, 2, 5 (16 câu) | Chương HK2: 6, 8, 9 (16 câu)
  // Bloom: 8 NB | 8 TH | 8 VD | 8 VDC
  // Format: 18 SINGLE_CHOICE | 7 TRUE_FALSE | 7 SHORT_ANSWER
  // ============================================================================

  // --- TOAN_SO: NHẬN BIẾT (8 SINGLE_CHOICE) ---
  {
    id: 'g10-toan-so-01',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Phủ định mệnh đề chứa lượng từ',
    trapTag: 'Quên đổi dấu bất đẳng thức thành dấu có dấu bằng khi phủ định',
    title: 'Phủ định mệnh đề chứa kí hiệu với mọi',
    question:
      'Mệnh đề phủ định của mệnh đề $P: "\\forall x \\in \\mathbb{R},\\; x^2 + 2x + 3 > 0"$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\overline{P}: "\\exists x \\in \\mathbb{R},\\; x^2 + 2x + 3 < 0"$' },
      { key: 'B', content: '$\\overline{P}: "\\exists x \\in \\mathbb{R},\\; x^2 + 2x + 3 \\le 0"$' },
      { key: 'C', content: '$\\overline{P}: "\\forall x \\in \\mathbb{R},\\; x^2 + 2x + 3 \\le 0"$' },
      { key: 'D', content: '$\\overline{P}: "\\exists x \\in \\mathbb{R},\\; x^2 + 2x + 3 \\ge 0"$' },
    ],
    correctChoice: 'B',
    explanation:
      'Khi phủ định mệnh đề chứa lượng từ, ta đổi $\\forall$ thành $\\exists$ và phủ định mệnh đề $x^2 + 2x + 3 > 0$ thành $x^2 + 2x + 3 \\le 0$. Do đó $\\overline{P}: "\\exists x \\in \\mathbb{R},\\; x^2 + 2x + 3 \\le 0"$.',
  },
  {
    id: 'g10-toan-so-02',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 2,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Nghiệm của bất phương trình bậc nhất hai ẩn',
    trapTag: 'Thay nhầm thứ tự hoành độ x và tung độ y',
    title: 'Kiểm tra điểm thuộc miền nghiệm BPT bậc nhất hai ẩn',
    question:
      'Cặp số nào sau đây là một nghiệm của bất phương trình bậc nhất hai ẩn $2x - 3y + 1 \\le 0$?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$(2; 1)$' },
      { key: 'B', content: '$(0; 0)$' },
      { key: 'C', content: '$(1; 2)$' },
      { key: 'D', content: '$(3; 2)$' },
    ],
    correctChoice: 'C',
    explanation:
      'Thay từng cặp số vào vế trái $2x - 3y + 1$: với $(2;1)$ được $2 > 0$; với $(0;0)$ được $1 > 0$; với $(1;2)$ được $2(1) - 3(2) + 1 = -3 \\le 0$ (thỏa mãn); với $(3;2)$ được $1 > 0$. Chọn C.',
  },
  {
    id: 'g10-toan-so-03',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Trung vị của mẫu số liệu không ghép nhóm',
    trapTag: 'Nhầm lẫn giữa số trung bình và trung vị',
    title: 'Tìm trung vị của mẫu số liệu có số phần tử lẻ',
    question:
      'Điểm kiểm tra môn Toán của $7$ học sinh trong một tổ được sắp xếp theo thứ tự không giảm là: $5;\\; 6;\\; 7;\\; 7;\\; 8;\\; 9;\\; 10$. Trung vị $M_e$ của mẫu số liệu trên bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$6.5$' },
      { key: 'B', content: '$7$' },
      { key: 'C', content: '$7.5$' },
      { key: 'D', content: '$8$' },
    ],
    correctChoice: 'B',
    explanation:
      'Mẫu số liệu đã được sắp xếp theo thứ tự không giảm và có $n = 7$ (lẻ) giá trị. Trung vị là giá trị đứng ở vị trí chính giữa (thứ $\\frac{7+1}{2} = 4$), tức là $M_e = 7$.',
  },
  {
    id: 'g10-toan-so-04',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Khoảng biến thiên của mẫu số liệu',
    trapTag: 'Lấy số cuối trừ số đầu khi mẫu chưa sắp xếp',
    title: 'Tính khoảng biến thiên của mẫu số liệu chưa sắp xếp',
    question:
      'Thời gian (tính theo phút) hoàn thành một bài tập của $8$ học sinh được ghi lại như sau: $12;\\; 15;\\; 18;\\; 14;\\; 21;\\; 15;\\; 25;\\; 19$. Khoảng biến thiên $R$ của mẫu số liệu này là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$13$' },
      { key: 'B', content: '$11$' },
      { key: 'C', content: '$15$' },
      { key: 'D', content: '$7$' },
    ],
    correctChoice: 'A',
    explanation:
      'Trong mẫu số liệu, giá trị lớn nhất là $x_{\\max} = 25$ và giá trị nhỏ nhất là $x_{\\min} = 12$. Do đó khoảng biến thiên là $R = 25 - 12 = 13$.',
  },
  {
    id: 'g10-toan-so-05',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Tọa độ đỉnh của parabol',
    trapTag: 'Nhầm công thức hoành độ đỉnh thành b/(2a) hoặc -b/a',
    title: 'Tìm tọa độ đỉnh parabol bậc hai',
    question: 'Tọa độ đỉnh $I$ của parabol $(P): y = 2x^2 - 4x + 5$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$I(1; 3)$' },
      { key: 'B', content: '$I(-1; 11)$' },
      { key: 'C', content: '$I(2; 5)$' },
      { key: 'D', content: '$I(1; 5)$' },
    ],
    correctChoice: 'A',
    explanation:
      'Hoành độ đỉnh là $x_I = -\\frac{b}{2a} = -\\frac{-4}{2 \\cdot 2} = 1$. Tung độ đỉnh là $y_I = 2(1)^2 - 4(1) + 5 = 3$. Vậy $I(1; 3)$.',
  },
  {
    id: 'g10-toan-so-06',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Bất phương trình bậc hai một ẩn',
    trapTag: 'Nhầm quy tắc trong trái ngoài cùng hoặc lấy cả dấu bằng',
    title: 'Giải bất phương trình bậc hai cơ bản',
    question: 'Tập nghiệm của bất phương trình $x^2 - 5x + 6 < 0$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$(-\\infty; 2) \\cup (3; +\\infty)$' },
      { key: 'B', content: '$[2; 3]$' },
      { key: 'C', content: '$(2; 3)$' },
      { key: 'D', content: '$(-3; -2)$' },
    ],
    correctChoice: 'C',
    explanation:
      'Tam thức $f(x) = x^2 - 5x + 6$ có hệ số $a = 1 > 0$ và hai nghiệm phân biệt $x = 2$, $x = 3$. Theo định lí về dấu tam thức bậc hai, $f(x) < 0 \\iff x \\in (2; 3)$.',
  },
  {
    id: 'g10-toan-so-07',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 8,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Quy tắc cộng và quy tắc nhân',
    trapTag: 'Dùng nhầm quy tắc cộng thay cho quy tắc nhân',
    title: 'Ứng dụng quy tắc nhân chọn cặp đôi',
    question:
      'Một lớp học có $18$ học sinh nam và $12$ học sinh nữ. Có bao nhiêu cách chọn một cặp gồm $1$ học sinh nam và $1$ học sinh nữ để dẫn chương trình văn nghệ?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$30$' },
      { key: 'B', content: '$216$' },
      { key: 'C', content: '$108$' },
      { key: 'D', content: '$435$' },
    ],
    correctChoice: 'B',
    explanation:
      'Việc chọn cặp gồm hai công đoạn liên tiếp: chọn $1$ học sinh nam có $18$ cách, sau đó chọn $1$ học sinh nữ có $12$ cách. Theo quy tắc nhân, có $18 \\times 12 = 216$ cách chọn.',
  },
  {
    id: 'g10-toan-so-08',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 9,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Định nghĩa cổ điển của xác suất',
    trapTag: 'Đếm thiếu số kết quả thuận lợi của biến cố',
    title: 'Tính xác suất gieo một con xúc xắc',
    question:
      'Gieo ngẫu nhiên một con xúc xắc cân đối và đồng chất $6$ mặt một lần. Xác suất để xuất hiện mặt có số chấm chia hết cho $3$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\frac{1}{6}$' },
      { key: 'B', content: '$\\frac{1}{2}$' },
      { key: 'C', content: '$\\frac{1}{3}$' },
      { key: 'D', content: '$\\frac{2}{3}$' },
    ],
    correctChoice: 'C',
    explanation:
      'Không gian mẫu $\\Omega = \\{1; 2; 3; 4; 5; 6\\}$ có $n(\\Omega) = 6$. Biến cố $A$: "Xuất hiện mặt có số chấm chia hết cho 3" gồm $A = \\{3; 6\\}$ nên $n(A) = 2$. Vậy $P(A) = \\frac{2}{6} = \\frac{1}{3}$.',
  },

  // --- TOAN_SO: THÔNG HIỂU (5 SINGLE_CHOICE + 3 TRUE_FALSE) ---
  {
    id: 'g10-toan-so-09',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Phép toán hiệu trên tập con của R',
    trapTag: 'Sai ngoặc vuông/ngoặc tròn tại đầu mút biên khi lấy hiệu tập hợp',
    title: 'Tìm hiệu của hai khoảng, nửa khoảng trên trục số',
    question:
      'Cho hai tập hợp $A = [-2; 5)$ và $B = (1; 7]$. Tập hợp $A \\setminus B$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$[-2; 1)$' },
      { key: 'B', content: '$[-2; 1]$' },
      { key: 'C', content: '$(1; 5)$' },
      { key: 'D', content: '$[5; 7]$' },
    ],
    correctChoice: 'B',
    explanation:
      'Ta có $x \\in A \\setminus B \\iff x \\in A$ và $x \\notin B$. Với $x \\in [-2; 5)$ và $x \\notin (1; 7]$, ta thu được $-2 \\le x \\le 1$. Lưu ý $1 \\in A$ và $1 \\notin B$ nên $1 \\in A \\setminus B$. Vậy $A \\setminus B = [-2; 1]$.',
  },
  {
    id: 'g10-toan-so-10',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 2,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Miền nghiệm của hệ bất phương trình bậc nhất hai ẩn',
    trapTag: 'Chỉ kiểm tra một bất phương trình mà quên kiểm tra toàn bộ hệ',
    title: 'Xác định điểm không thuộc miền nghiệm hệ BPT',
    question:
      'Cho hệ bất phương trình $\\begin{cases} x + y \\le 4 \\\\ x - 2y \\ge -2 \\\\ y \\ge 0 \\end{cases}$. Điểm nào sau đây KHÔNG thuộc miền nghiệm của hệ bất phương trình đã cho?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$O(0; 0)$' },
      { key: 'B', content: '$M(2; 1)$' },
      { key: 'C', content: '$N(1; 2)$' },
      { key: 'D', content: '$P(2; 2)$' },
    ],
    correctChoice: 'C',
    explanation:
      'Thay tọa độ $N(1; 2)$ vào bất phương trình thứ hai của hệ: $1 - 2(2) = -3 < -2$ (không thỏa mãn $x - 2y \\ge -2$). Các điểm $O(0;0)$, $M(2;1)$ và $P(2;2)$ đều thỏa mãn cả ba bất phương trình.',
  },
  {
    id: 'g10-toan-so-11',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Sự biến thiên của hàm số bậc hai',
    trapTag: 'Nhầm chiều biến thiên khi hệ số a âm và nhầm hoành độ đỉnh với tung độ đỉnh',
    title: 'Xác định khoảng nghịch biến của hàm số bậc hai',
    question: 'Hàm số bậc hai $y = -x^2 + 6x - 5$ nghịch biến trên khoảng nào sau đây?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$(-\\infty; 3)$' },
      { key: 'B', content: '$(3; +\\infty)$' },
      { key: 'C', content: '$(-\\infty; 4)$' },
      { key: 'D', content: '$(-3; +\\infty)$' },
    ],
    correctChoice: 'B',
    explanation:
      'Hàm số có $a = -1 < 0$ và hoành độ đỉnh $x_I = -\\frac{6}{2(-1)} = 3$. Vì $a < 0$, bề lõm parabol quay xuống nên hàm số đồng biến trên $(-\\infty; 3)$ và nghịch biến trên $(3; +\\infty)$.',
  },
  {
    id: 'g10-toan-so-12',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 8,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Quy tắc đếm và chỉnh hợp lập số tự nhiên',
    trapTag: 'Chọn chữ số hàng trăm trước dẫn đến tính sai số cách chọn chữ số tận cùng chẵn',
    title: 'Đếm số tự nhiên chẵn có 3 chữ số khác nhau',
    question:
      'Từ các chữ số $1;\\; 2;\\; 3;\\; 4;\\; 5;\\; 6$, có thể lập được bao nhiêu số tự nhiên chẵn gồm $3$ chữ số đôi một khác nhau?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$60$' },
      { key: 'B', content: '$120$' },
      { key: 'C', content: '$108$' },
      { key: 'D', content: '$20$' },
    ],
    correctChoice: 'A',
    explanation:
      'Gọi số cần lập là $\\overline{abc}$. Vì số là số chẵn nên $c \\in \\{2; 4; 6\\}$: có $3$ cách chọn $c$. Chọn chữ số $a$ từ $5$ chữ số còn lại có $5$ cách. Chọn chữ số $b$ từ $4$ chữ số còn lại có $4$ cách. Vậy có $3 \\times 5 \\times 4 = 60$ số.',
  },
  {
    id: 'g10-toan-so-13',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 9,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Xác suất chọn đối tượng bằng tổ hợp',
    trapTag: 'Dùng chỉnh hợp thay vì tổ hợp khi rút đồng thời',
    title: 'Tính xác suất lấy được hai viên bi khác màu',
    question:
      'Một hộp chứa $5$ viên bi xanh và $4$ viên bi đỏ có kích thước và khối lượng như nhau. Lấy ngẫu nhiên đồng thời $2$ viên bi từ hộp. Xác suất để lấy được $2$ viên bi khác màu là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\frac{4}{9}$' },
      { key: 'B', content: '$\\frac{5}{9}$' },
      { key: 'C', content: '$\\frac{5}{18}$' },
      { key: 'D', content: '$\\frac{2}{9}$' },
    ],
    correctChoice: 'B',
    explanation:
      'Số phần tử không gian mẫu là $n(\\Omega) = C_9^2 = 36$. Số cách lấy $1$ bi xanh và $1$ bi đỏ là $n(A) = C_5^1 \\cdot C_4^1 = 5 \\times 4 = 20$. Xác suất cần tìm là $P(A) = \\frac{20}{36} = \\frac{5}{9}$.',
  },
  {
    id: 'g10-toan-so-14',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Tập hợp và các phép toán trên tập hợp hữu hạn',
    trapTag: 'Quên số 0 thuộc tập số tự nhiên N hoặc bỏ sót nghiệm âm trong tập Z',
    title: 'Xác định phần tử và phép toán giữa hai tập hợp số',
    question:
      'Cho hai tập hợp $A = \\{x \\in \\mathbb{Z} \\mid (x^2 - 4)(x - 1) = 0\\}$ và $B = \\{x \\in \\mathbb{N} \\mid x < 4\\}$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Tập hợp $A$ có đúng $3$ phần tử.',
        isCorrect: true,
        explain:
          'Phương trình $(x^2 - 4)(x - 1) = 0$ có các nghiệm nguyên $x = -2;\\; 1;\\; 2$ nên $A = \\{-2; 1; 2\\}$ có $3$ phần tử.',
      },
      {
        subId: 'b',
        statement: 'Giao của hai tập hợp là $A \\cap B = \\{1; 2\\}$.',
        isCorrect: true,
        explain:
          'Ta có $B = \\{0; 1; 2; 3\\}$. Các phần tử chung của $A$ và $B$ là $1$ và $2$, nên $A \\cap B = \\{1; 2\\}$.',
      },
      {
        subId: 'c',
        statement: '$A \\subset B$.',
        isCorrect: false,
        explain:
          'Phần tử $-2 \\in A$ nhưng $-2 \\notin B$, do đó $A$ không là tập con của $B$.',
      },
      {
        subId: 'd',
        statement: 'Tập hợp $B \\setminus A$ có đúng $2$ phần tử.',
        isCorrect: true,
        explain:
          'Ta có $B \\setminus A = \\{0; 1; 2; 3\\} \\setminus \\{-2; 1; 2\\} = \\{0; 3\\}$, gồm đúng $2$ phần tử.',
      },
    ],
    explanation:
      'Liệt kê tường minh $A = \\{-2; 1; 2\\}$ và $B = \\{0; 1; 2; 3\\}$, sau đó kiểm tra từng quan hệ tập hợp: a) Đúng, b) Đúng, c) Sai, d) Đúng.',
  },
  {
    id: 'g10-toan-so-15',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Số trung bình, trung vị và tứ phân vị',
    trapTag: 'Gộp cả trung vị Q2 vào nửa dưới khi tìm Q1 với mẫu số liệu lẻ',
    title: 'Phân tích các số đặc trưng đo xu thế trung tâm và độ phân tán',
    question:
      'Số cuốn sách đọc trong một năm của $9$ học sinh (đã sắp xếp tăng dần) được cho bởi mẫu số liệu: $2;\\; 3;\\; 4;\\; 5;\\; 6;\\; 7;\\; 8;\\; 9;\\; 10$. Xét tính đúng sai của các khẳng định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Số trung bình của mẫu số liệu là $\\bar{x} = 6$.',
        isCorrect: true,
        explain:
          'Tổng $9$ giá trị là $2+3+4+5+6+7+8+9+10 = 54$, suy ra $\\bar{x} = \\frac{54}{9} = 6$.',
      },
      {
        subId: 'b',
        statement: 'Tứ phân vị thứ nhất của mẫu số liệu là $Q_1 = 3$.',
        isCorrect: false,
        explain:
          'Vì $n = 9$ lẻ nên $Q_2 = 6$. Nửa số liệu bên trái (không gồm $Q_2$) là $2;\\; 3;\\; 4;\\; 5$, suy ra $Q_1 = \\frac{3+4}{2} = 3.5$.',
      },
      {
        subId: 'c',
        statement: 'Khoảng tứ phân vị của mẫu số liệu là $\\Delta_Q = 5$.',
        isCorrect: true,
        explain:
          'Nửa số liệu bên phải là $7;\\; 8;\\; 9;\\; 10$ nên $Q_3 = \\frac{8+9}{2} = 8.5$. Do đó $\\Delta_Q = Q_3 - Q_1 = 8.5 - 3.5 = 5$.',
      },
      {
        subId: 'd',
        statement:
          'Nếu bổ sung thêm một học sinh đọc $20$ cuốn sách vào mẫu số liệu thì số trung bình tăng lên còn trung vị không thay đổi.',
        isCorrect: false,
        explain:
          'Khi thêm $20$, mẫu mới có $10$ phần tử: $2; 3; 4; 5; 6; 7; 8; 9; 10; 20$. Trung bình mới là $7.4 > 6$, nhưng trung vị mới là $\\frac{6+7}{2} = 6.5 \\neq 6$.',
      },
    ],
    explanation:
      'Với mẫu số liệu $9$ phần tử: $\\bar{x} = 6$, $Q_2 = 6$, $Q_1 = 3.5$, $Q_3 = 8.5$, $\\Delta_Q = 5$. Khi thêm giá trị $20$, cỡ mẫu thành $10$ (chẵn) nên trung vị đổi thành $6.5$.',
  },
  {
    id: 'g10-toan-so-16',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Đồ thị hàm số bậc hai và xét dấu tam thức',
    trapTag: 'Nhầm khoảng đồng biến/nghịch biến hoặc đếm thiếu nghiệm nguyên tại hai đầu mút',
    title: 'Khảo sát đồ thị và dấu của hàm số bậc hai',
    question:
      'Cho hàm số bậc hai $f(x) = x^2 - 4x + 3$ có đồ thị là parabol $(P)$. Xét tính đúng sai của các khẳng định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Trục đối xứng của $(P)$ là đường thẳng $x = 2$.',
        isCorrect: true,
        explain: 'Hoành độ đỉnh là $x_I = -\\frac{-4}{2 \\cdot 1} = 2$, nên trục đối xứng là $x = 2$.',
      },
      {
        subId: 'b',
        statement: 'Giá trị nhỏ nhất của hàm số trên $\\mathbb{R}$ bằng $-1$.',
        isCorrect: true,
        explain:
          'Vì $a = 1 > 0$, hàm số đạt giá trị nhỏ nhất tại đỉnh: $y_I = f(2) = 2^2 - 4(2) + 3 = -1$.',
      },
      {
        subId: 'c',
        statement: 'Hàm số đồng biến trên khoảng $(-\\infty; 2)$.',
        isCorrect: false,
        explain:
          'Do $a = 1 > 0$, hàm số nghịch biến trên $(-\\infty; 2)$ và đồng biến trên $(2; +\\infty)$.',
      },
      {
        subId: 'd',
        statement: 'Bất phương trình $f(x) \\le 0$ có đúng $3$ nghiệm nguyên.',
        isCorrect: true,
        explain:
          '$x^2 - 4x + 3 \\le 0 \\iff 1 \\le x \\le 3$. Các nghiệm nguyên là $x \\in \\{1; 2; 3\\}$, có đúng $3$ nghiệm.',
      },
    ],
    explanation:
      'Parabol $(P)$ có $a = 1 > 0$, đỉnh $I(2; -1)$, trục đối xứng $x = 2$, cắt $Ox$ tại $x = 1$ và $x = 3$. Từ đó xác định chính xác từng khẳng định.',
  },

  // --- TOAN_SO: VẬN DỤNG (3 SINGLE_CHOICE + 3 TRUE_FALSE + 2 SHORT_ANSWER) ---
  {
    id: 'g10-toan-so-17',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Ứng dụng biểu đồ Ven giải toán tập hợp',
    trapTag: 'Quên trừ số học sinh không thích cả hai môn trước khi áp dụng công thức hợp',
    title: 'Bài toán thực tế về số phần tử hợp và giao hai tập hợp',
    question:
      'Lớp 10A có $45$ học sinh, trong đó có $25$ học sinh thích môn Toán, $20$ học sinh thích môn Tin học và $8$ học sinh không thích môn nào trong hai môn này. Hỏi lớp 10A có bao nhiêu học sinh thích cả hai môn Toán và Tin học?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$8$' },
      { key: 'B', content: '$10$' },
      { key: 'C', content: '$12$' },
      { key: 'D', content: '$5$' },
    ],
    correctChoice: 'A',
    explanation:
      'Gọi $A, B$ lần lượt là tập hợp học sinh thích Toán và Tin học. Số học sinh thích ít nhất một trong hai môn là $n(A \\cup B) = 45 - 8 = 37$. Theo công thức $n(A \\cap B) = n(A) + n(B) - n(A \\cup B) = 25 + 20 - 37 = 8$.',
  },
  {
    id: 'g10-toan-so-18',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Phương sai và độ lệch chuẩn',
    trapTag: 'Nhầm phương sai với độ lệch chuẩn (lấy căn bậc hai) hoặc quên chia cho n',
    title: 'Tính phương sai của mẫu số liệu không ghép nhóm',
    question:
      'Cho mẫu số liệu gồm $5$ giá trị: $4;\\; 6;\\; 8;\\; 10;\\; 12$. Phương sai $s^2 = \\frac{1}{n}\\sum_{i=1}^{n}(x_i - \\bar{x})^2$ của mẫu số liệu trên bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$8$' },
      { key: 'B', content: '$2\\sqrt{2}$' },
      { key: 'C', content: '$10$' },
      { key: 'D', content: '$40$' },
    ],
    correctChoice: 'A',
    explanation:
      'Số trung bình là $\\bar{x} = \\frac{4+6+8+10+12}{5} = 8$. Phương sai là $s^2 = \\frac{(4-8)^2 + (6-8)^2 + (8-8)^2 + (10-8)^2 + (12-8)^2}{5} = \\frac{16 + 4 + 0 + 4 + 16}{5} = \\frac{40}{5} = 8$.',
  },
  {
    id: 'g10-toan-so-19',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 8,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Khai triển nhị thức Newton',
    trapTag: 'Quên dấu âm của (-1)^k hoặc tính sai lũy thừa của hệ số 2',
    title: 'Tìm hệ số trong khai triển nhị thức Newton bậc 5',
    question: 'Hệ số của $x^3$ trong khai triển của biểu thức $(2x - 1)^5$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$-80$' },
      { key: 'B', content: '$80$' },
      { key: 'C', content: '$40$' },
      { key: 'D', content: '$-40$' },
    ],
    correctChoice: 'B',
    explanation:
      'Số hạng tổng quát trong khai triển $(2x - 1)^5$ là $C_5^k (2x)^{5-k}(-1)^k = C_5^k \\cdot 2^{5-k} \\cdot (-1)^k x^{5-k}$. Để có $x^3$ thì $5 - k = 3 \\iff k = 2$. Hệ số cần tìm là $C_5^2 \\cdot 2^3 \\cdot (-1)^2 = 10 \\cdot 8 \\cdot 1 = 80$.',
  },
  {
    id: 'g10-toan-so-20',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 2,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Tìm cực trị biểu thức tuyến tính trên miền nghiệm hệ BPT',
    trapTag: 'Xác định sai đỉnh biên của miền tứ giác nghiệm',
    title: 'Phân tích miền nghiệm và GTLN của biểu thức bậc nhất hai ẩn',
    question:
      'Cho hệ bất phương trình $\\begin{cases} x \\ge 0 \\\\ y \\ge 0 \\\\ x + y \\le 6 \\\\ 2x + y \\le 8 \\end{cases}$ và biểu thức $F(x; y) = 3x + 2y$. Xét tính đúng sai của các khẳng định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Miền nghiệm của hệ là miền tứ giác $OABC$ (kể cả biên) với các đỉnh $O(0; 0)$, $A(4; 0)$, $B(2; 4)$ và $C(0; 6)$.',
        isCorrect: true,
        explain:
          'Giao điểm các đường biên thỏa mãn hệ là $O(0;0)$, $A(4;0)$ (từ $y=0, 2x+y=8$), $B(2;4)$ (từ $x+y=6, 2x+y=8$), và $C(0;6)$ (từ $x=0, x+y=6$).',
      },
      {
        subId: 'b',
        statement: 'Điểm $M(3; 3)$ thuộc miền nghiệm của hệ bất phương trình.',
        isCorrect: false,
        explain:
          'Thay $M(3;3)$ vào $2x + y \\le 8$ ta được $2(3) + 3 = 9 > 8$ (vô lí), nên $M$ không thuộc miền nghiệm.',
      },
      {
        subId: 'c',
        statement:
          'Giá trị lớn nhất của biểu thức $F(x; y) = 3x + 2y$ trên miền nghiệm bằng $14$.',
        isCorrect: true,
        explain:
          'Tính giá trị tại các đỉnh: $F(0;0)=0$, $F(4;0)=12$, $F(2;4)=14$, $F(0;6)=12$. Vậy $\\max F = 14$ đạt tại $B(2;4)$.',
      },
      {
        subId: 'd',
        statement: 'Diện tích miền nghiệm của hệ bất phương trình bằng $14$.',
        isCorrect: true,
        explain:
          'Chia tứ giác $OABC$ bằng đường thẳng $x = 2$: phần $0 \\le x \\le 2$ là hình thang có diện tích $\\frac{6+4}{2} \\cdot 2 = 10$; phần $2 \\le x \\le 4$ là tam giác vuông có diện tích $\\frac{1}{2} \\cdot 2 \\cdot 4 = 4$. Tổng diện tích bằng $14$.',
      },
    ],
    explanation:
      'Miền nghiệm là tứ giác lồi có 4 đỉnh $O(0;0), A(4;0), B(2;4), C(0;6)$, diện tích $S = 14$ và biểu thức $F(x;y) = 3x+2y$ đạt cực đại bằng $14$ tại $B(2;4)$.',
  },
  {
    id: 'g10-toan-so-21',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 8,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Tổ hợp và bài toán chọn nhóm có điều kiện',
    trapTag: 'Nhầm quy tắc cộng với quy tắc nhân khi chọn hai công đoạn đồng thời',
    title: 'Đếm số cách chọn nhóm học sinh thỏa điều kiện ràng buộc',
    question:
      'Một tổ có $6$ học sinh nam và $4$ học sinh nữ. Giáo viên cần chọn một nhóm gồm $4$ học sinh để tham gia trực nhật. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Số cách chọn $4$ học sinh bất kì từ tổ là $210$.',
        isCorrect: true,
        explain: 'Số cách chọn $4$ học sinh từ $10$ học sinh là $C_{10}^4 = \\frac{10 \\cdot 9 \\cdot 8 \\cdot 7}{24} = 210$.',
      },
      {
        subId: 'b',
        statement: 'Số cách chọn $2$ học sinh nam và $2$ học sinh nữ là $21$.',
        isCorrect: false,
        explain:
          'Phải dùng quy tắc nhân: $C_6^2 \\cdot C_4^2 = 15 \\times 6 = 90$ cách (không phải cộng $15 + 6 = 21$).',
      },
      {
        subId: 'c',
        statement: 'Số cách chọn $4$ học sinh trong đó có ít nhất $1$ học sinh nữ là $195$.',
        isCorrect: true,
        explain:
          'Dùng phần bù (trừ đi trường hợp chọn cả $4$ nam): $C_{10}^4 - C_6^4 = 210 - 15 = 195$.',
      },
      {
        subId: 'd',
        statement: 'Số cách chọn $4$ học sinh có cùng giới tính là $16$.',
        isCorrect: true,
        explain:
          'Chọn cả $4$ nam có $C_6^4 = 15$ cách hoặc chọn cả $4$ nữ có $C_4^4 = 1$ cách. Tổng cộng có $15 + 1 = 16$ cách.',
      },
    ],
    explanation:
      'Áp dụng công thức tổ hợp $C_n^k$ kết hợp quy tắc cộng, quy tắc nhân và phương pháp đếm phần bù để kiểm chứng từng mệnh đề.',
  },
  {
    id: 'g10-toan-so-22',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 9,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Xác suất với phép thử gieo hai con xúc xắc',
    trapTag: 'Quên hoán vị hai con xúc xắc hoặc nhầm lớn hơn 10 thành lớn hơn hoặc bằng 10',
    title: 'Tính xác suất các biến cố khi gieo hai con xúc xắc',
    question:
      'Gieo đồng thời hai con xúc xắc cân đối và đồng chất (mỗi con có $6$ mặt đánh số từ $1$ đến $6$). Xét tính đúng sai của các khẳng định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Số phần tử của không gian mẫu là $n(\\Omega) = 36$.',
        isCorrect: true,
        explain: 'Mỗi con xúc xắc có $6$ khả năng nên $n(\\Omega) = 6 \\times 6 = 36$.',
      },
      {
        subId: 'b',
        statement: 'Xác suất để tổng số chấm trên hai mặt bằng $7$ là $\\frac{1}{6}$.',
        isCorrect: true,
        explain:
          'Có $6$ cặp thỏa mãn: $(1;6), (2;5), (3;4), (4;3), (5;2), (6;1)$. Xác suất là $\\frac{6}{36} = \\frac{1}{6}$.',
      },
      {
        subId: 'c',
        statement: 'Xác suất để tổng số chấm trên hai mặt lớn hơn $10$ là $\\frac{1}{9}$.',
        isCorrect: false,
        explain:
          'Tổng lớn hơn $10$ tức là bằng $11$ hoặc $12$, chỉ gồm $3$ kết quả $(5;6), (6;5), (6;6)$, nên xác suất là $\\frac{3}{36} = \\frac{1}{12}$.',
      },
      {
        subId: 'd',
        statement: 'Xác suất để tích số chấm trên hai mặt là số chẵn bằng $\\frac{3}{4}$.',
        isCorrect: true,
        explain:
          'Biến cố đối là tích lẻ (cả hai mặt đều lẻ), có $3 \\times 3 = 9$ kết quả. Do đó $P = 1 - \\frac{9}{36} = \\frac{27}{36} = \\frac{3}{4}$.',
      },
    ],
    explanation:
      'Với không gian mẫu $n(\\Omega) = 36$, liệt kê các cặp $(a;b)$ thuận lợi và dùng biến cố đối cho câu d) để thu được kết quả chính xác.',
  },
  {
    id: 'g10-toan-so-23',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Phát hiện giá trị bất thường bằng khoảng tứ phân vị',
    trapTag: 'Tính sai Q1, Q3 của mẫu có cỡ chẵn n = 10 hoặc nhầm hệ số 1.5',
    title: 'Tính ngưỡng trên xác định giá trị bất thường của mẫu số liệu',
    question:
      'Chiều cao (đơn vị: cm) của $10$ cây giống được ghi lại theo thứ tự tăng dần là: $15;\\; 18;\\; 20;\\; 22;\\; 24;\\; 26;\\; 28;\\; 30;\\; 32;\\; 60$. Theo quy tắc phát hiện giá trị bất thường (lớn hơn $Q_3 + 1{,}5\\Delta_Q$), hãy tính giá trị ngưỡng trên $Q_3 + 1{,}5\\Delta_Q$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '45',
    explanation:
      'Mẫu có $n = 10$ giá trị. Nửa dưới gồm $5$ giá trị $15; 18; 20; 22; 24$ có trung vị $Q_1 = 20$. Nửa trên gồm $5$ giá trị $26; 28; 30; 32; 60$ có trung vị $Q_3 = 30$. Khoảng tứ phân vị $\\Delta_Q = Q_3 - Q_1 = 30 - 20 = 10$. Ngưỡng trên là $Q_3 + 1{,}5\\Delta_Q = 30 + 1{,}5 \\times 10 = 45$ (do $60 > 45$ nên $60$ là giá trị bất thường).',
  },
  {
    id: 'g10-toan-so-24',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Phương trình quy về phương trình bậc hai',
    trapTag: 'Bình phương hai vế nhưng quên đặt điều kiện không âm cho vế phải nên nhận nghiệm ngoại lai',
    title: 'Giải phương trình chứa căn thức quy về bậc hai',
    question:
      'Phương trình $\\sqrt{2x^2 - 3x - 2} = x - 2$ có nghiệm thực duy nhất $x = x_0$. Tìm giá trị của $x_0$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '2',
    explanation:
      'Điều kiện để vế phải không âm là $x - 2 \\ge 0 \\iff x \\ge 2$. Bình phương hai vế phương trình: $2x^2 - 3x - 2 = (x - 2)^2 \\iff 2x^2 - 3x - 2 = x^2 - 4x + 4 \\iff x^2 + x - 6 = 0 \\iff x = 2$ hoặc $x = -3$. So với điều kiện $x \\ge 2$, ta loại $x = -3$ và nhận nghiệm duy nhất $x_0 = 2$ (thử lại: $\\sqrt{0} = 0$, đúng).',
  },

  // --- TOAN_SO: VẬN DỤNG CAO (2 SINGLE_CHOICE + 1 TRUE_FALSE + 5 SHORT_ANSWER) ---
  {
    id: 'g10-toan-so-25',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Tìm tham số m thỏa quan hệ tập hợp con',
    trapTag: 'Xử lí sai dấu bằng tại hai đầu mút có ngoặc vuông và ngoặc tròn khác loại',
    title: 'Tìm số giá trị nguyên của tham số để A là tập con của B',
    question:
      'Cho hai tập hợp $A = [m - 1; m + 3)$ và $B = (-2; 5]$. Có bao nhiêu giá trị nguyên của tham số $m$ để $A \\subset B$?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$2$' },
      { key: 'B', content: '$3$' },
      { key: 'C', content: '$4$' },
      { key: 'D', content: '$5$' },
    ],
    correctChoice: 'B',
    explanation:
      'Vì $m - 1 < m + 3$ nên $A \\neq \\emptyset$ với mọi $m$. Để $A \\subset B$: đầu mút trái $m - 1 \\in A$ phải thuộc $B = (-2; 5]$ nên $m - 1 > -2 \\iff m > -1$; đầu mút phải $m + 3 \\notin A$ cần thỏa mãn $m + 3 \\le 5 \\iff m \\le 2$. Vậy $-1 < m \\le 2$. Do $m \\in \\mathbb{Z}$ nên $m \\in \\{0; 1; 2\\}$, có $3$ giá trị.',
  },
  {
    id: 'g10-toan-so-26',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 9,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Xác suất cổ điển kết hợp chia hết số học',
    trapTag: 'Quên xét các trường hợp cả 3 số có cùng số dư khi chia cho 3',
    title: 'Tính xác suất chọn 3 số có tổng chia hết cho 3',
    question:
      'Chọn ngẫu nhiên $3$ số khác nhau từ tập hợp $S = \\{1; 2; 3; 4; 5; 6; 7; 8; 9\\}$. Xác suất để tổng của $3$ số được chọn là một số chia hết cho $3$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\frac{5}{14}$' },
      { key: 'B', content: '$\\frac{9}{28}$' },
      { key: 'C', content: '$\\frac{1}{3}$' },
      { key: 'D', content: '$\\frac{3}{7}$' },
    ],
    correctChoice: 'A',
    explanation:
      'Không gian mẫu $n(\\Omega) = C_9^3 = 84$. Chia $S$ thành $3$ nhóm theo số dư khi chia cho $3$: $S_0 = \\{3; 6; 9\\}$, $S_1 = \\{1; 4; 7\\}$, $S_2 = \\{2; 5; 8\\}$ (mỗi nhóm $3$ số). Tổng $3$ số chia hết cho $3$ khi cả $3$ số cùng nhóm ($3 \\cdot C_3^3 = 3$ cách) hoặc mỗi nhóm $1$ số ($3 \\cdot 3 \\cdot 3 = 27$ cách). Suy ra $n(A) = 3 + 27 = 30$, nên $P(A) = \\frac{30}{84} = \\frac{5}{14}$.',
  },
  {
    id: 'g10-toan-so-27',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 2,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Bài toán quy hoạch tuyến tính thực tế',
    trapTag: 'Nhầm hệ số ràng buộc giữa nguyên liệu thép và giờ công',
    title: 'Tối ưu hóa kế hoạch sản xuất của xưởng cơ khí',
    question:
      'Một xưởng cơ khí sản xuất hai loại sản phẩm $A$ và $B$. Để làm $1$ sản phẩm $A$ cần $2\\text{ kg}$ thép và $1$ giờ công; để làm $1$ sản phẩm $B$ cần $1\\text{ kg}$ thép và $2$ giờ công. Xưởng có tối đa $100\\text{ kg}$ thép và $80$ giờ công. Lợi nhuận mỗi sản phẩm $A$ là $400$ nghìn đồng, mỗi sản phẩm $B$ là $300$ nghìn đồng. Gọi $x, y$ lần lượt là số sản phẩm $A$ và $B$ sản xuất được ($x, y \\ge 0$). Xét tính đúng sai của các khẳng định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Hệ bất phương trình biểu thị các ràng buộc của bài toán là $\\begin{cases} 2x + y \\le 100 \\\\ x + 2y \\le 80 \\\\ x \\ge 0,\\; y \\ge 0 \\end{cases}$.',
        isCorrect: true,
        explain:
          'Lượng thép sử dụng là $2x + y \\le 100$ và số giờ công sử dụng là $x + 2y \\le 80$, kèm $x \\ge 0, y \\ge 0$.',
      },
      {
        subId: 'b',
        statement:
          'Xưởng có đủ nguồn lực để sản xuất đồng thời $35$ sản phẩm loại $A$ và $25$ sản phẩm loại $B$.',
        isCorrect: false,
        explain:
          'Với $x = 35, y = 25$, tổng số giờ công cần dùng là $35 + 2(25) = 85 > 80$ giờ công, vượt quá giới hạn cho phép.',
      },
      {
        subId: 'c',
        statement: 'Lợi nhuận tối đa mà xưởng có thể thu được là $22$ triệu đồng.',
        isCorrect: true,
        explain:
          'Miền nghiệm có các đỉnh $(0;0), (50;0), (40;20), (0;40)$. Hàm lợi nhuận $L = 0{,}4x + 0{,}3y$ (triệu đồng) đạt lớn nhất tại $(40; 20)$ với $L = 0{,}4(40) + 0{,}3(20) = 22$ triệu đồng.',
      },
      {
        subId: 'd',
        statement:
          'Nếu xưởng chỉ sản xuất tối đa sản phẩm loại $A$ (không làm loại $B$) thì lợi nhuận thu được ít hơn phương án tối ưu đúng $2$ triệu đồng.',
        isCorrect: true,
        explain:
          'Khi $y = 0$, ta có $x_{\\max} = 50$, lợi nhuận là $50 \\times 0{,}4 = 20$ triệu đồng, ít hơn mức tối ưu $22 - 20 = 2$ triệu đồng.',
      },
    ],
    explanation:
      'Lập hệ BPT ràng buộc, tìm tọa độ các đỉnh $(0;0), (50;0), (40;20), (0;40)$ rồi so sánh giá trị hàm mục tiêu $L(x;y) = 0{,}4x + 0{,}3y$ tại các đỉnh.',
  },
  {
    id: 'g10-toan-so-28',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 2,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Bài toán tối ưu lợi nhuận nông nghiệp bằng hệ BPT',
    trapTag: 'Chỉ thử các điểm biên trên trục tọa độ mà bỏ qua giao điểm hai đường thẳng ràng buộc',
    title: 'Tìm lợi nhuận tối đa khi phân bổ diện tích canh tác',
    question:
      'Một hộ nông dân định trồng dứa và củ đậu trên diện tích tối đa $8\\text{ ha}$. Nếu trồng dứa cần $20$ công và thu lợi nhuận $3$ triệu đồng trên mỗi ha; nếu trồng củ đậu cần $30$ công và thu lợi nhuận $4$ triệu đồng trên mỗi ha. Biết tổng số công không vượt quá $180$ công. Hỏi lợi nhuận lớn nhất (đơn vị: triệu đồng) hộ nông dân có thể thu được là bao nhiêu?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '26',
    explanation:
      'Gọi $x, y$ ($x, y \\ge 0$) lần lượt là diện tích (ha) trồng dứa và củ đậu. Hệ ràng buộc: $x + y \\le 8$ và $20x + 30y \\le 180 \\iff 2x + 3y \\le 18$. Hàm lợi nhuận $L(x;y) = 3x + 4y$ (triệu đồng). Miền nghiệm có các đỉnh $(0;0)$, $(8;0)$, $(0;6)$ và giao điểm $(6;2)$. Ta có $L(0;0)=0$, $L(8;0)=24$, $L(0;6)=24$, $L(6;2) = 3(6)+4(2) = 26$. Vậy lợi nhuận lớn nhất là $26$ triệu đồng.',
  },
  {
    id: 'g10-toan-so-29',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Tìm ẩn số từ số trung bình và phương sai',
    trapTag: 'Nhầm lẫn giữa giá trị nhỏ a và giá trị lớn b khi giải hệ đối xứng',
    title: 'Xác định giá trị chưa biết của mẫu số liệu từ trung bình và phương sai',
    question:
      'Cho mẫu số liệu gồm $5$ giá trị: $2;\\; 4;\\; 6;\\; a;\\; b$ với $a, b$ là các số thực dương thỏa mãn $a < b$. Biết số trung bình của mẫu là $\\bar{x} = 6$ và phương sai $s^2 = \\frac{1}{5}\\sum_{i=1}^{5}(x_i - \\bar{x})^2 = 8$. Tính giá trị của $b$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '10',
    explanation:
      'Từ $\\bar{x} = 6 \\implies 2 + 4 + 6 + a + b = 30 \\implies a + b = 18$. Từ $s^2 = 8 \\implies (2-6)^2 + (4-6)^2 + (6-6)^2 + (a-6)^2 + (b-6)^2 = 40 \\implies (a-6)^2 + (b-6)^2 = 20$. Đặt $u = a - 6$, $v = b - 6$ ($u < v$), ta có $u + v = 6$ và $u^2 + v^2 = 20 \\implies uv = \\frac{36 - 20}{2} = 8$. Suy ra $u, v$ là nghiệm của $t^2 - 6t + 8 = 0$, nên $u = 2, v = 4$. Vậy $a = 8$ và $b = 10$.',
  },
  {
    id: 'g10-toan-so-30',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Tam thức bậc hai không đổi dấu trên R có tham số ở hệ số a',
    trapTag: 'Quên xét trường hợp suy biến hệ số a = 0 (m = 1)',
    title: 'Tìm số giá trị nguyên của tham số để BPT nghiệm đúng với mọi x',
    question:
      'Có bao nhiêu giá trị nguyên của tham số $m$ để bất phương trình $(m - 1)x^2 - 2(m - 1)x + 3 > 0$ nghiệm đúng với mọi $x \\in \\mathbb{R}$?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '3',
    explanation:
      'Trường hợp 1: $m - 1 = 0 \\iff m = 1$. Bất phương trình trở thành $3 > 0$, luôn đúng với mọi $x \\in \\mathbb{R}$ nên nhận $m = 1$. Trường hợp 2: $m \\neq 1$. Điều kiện để tam thức dương với mọi $x \\in \\mathbb{R}$ là $\\begin{cases} m - 1 > 0 \\\\ \\Delta\' = (m-1)^2 - 3(m-1) < 0 \\end{cases} \\iff \\begin{cases} m > 1 \\\\ (m-1)(m-4) < 0 \\end{cases} \\iff 1 < m < 4$. Kết hợp hai trường hợp ta được $1 \\le m < 4$, có $3$ giá trị nguyên là $m \\in \\{1; 2; 3\\}$.',
  },
  {
    id: 'g10-toan-so-31',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 8,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Hệ số khai triển tích đa thức chứa nhị thức Newton',
    trapTag: 'Chỉ lấy số hạng x^3 từ (1+3x)^4 mà quên số hạng (-x) nhân với x^2',
    title: 'Tìm hệ số của x^3 trong khai triển tích đa thức',
    question:
      'Tìm hệ số của $x^3$ trong khai triển của đa thức $P(x) = (2 - x)(1 + 3x)^4$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '162',
    explanation:
      'Khai triển $(1 + 3x)^4 = C_4^0 + C_4^1(3x) + C_4^2(3x)^2 + C_4^3(3x)^3 + C_4^4(3x)^4 = 1 + 12x + 54x^2 + 108x^3 + 81x^4$. Số hạng chứa $x^3$ trong $P(x) = (2 - x)(1 + 3x)^4$ được tạo bởi $2 \\cdot 108x^3 + (-x) \\cdot 54x^2 = (216 - 54)x^3 = 162x^3$. Vậy hệ số cần tìm là $162$.',
  },
  {
    id: 'g10-toan-so-32',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 9,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Xác suất nâng cao kết hợp phân loại theo tính chia hết cho 4',
    trapTag: 'Chỉ xét trường hợp có số chia hết cho 4 mà quên trường hợp có từ 2 số chẵn không chia hết cho 4',
    title: 'Tính xác suất rút 3 thẻ có tích chia hết cho 4',
    question:
      'Một hộp chứa $12$ thẻ giống nhau được đánh số từ $1$ đến $12$. Rút ngẫu nhiên đồng thời $3$ thẻ từ hộp. Biết xác suất để tích các số ghi trên $3$ thẻ chia hết cho $4$ là phân số tối giản $\\frac{a}{b}$ ($a, b \\in \\mathbb{N}^*$). Tính giá trị của $a + b$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '75',
    explanation:
      'Số phần tử không gian mẫu là $n(\\Omega) = C_{12}^3 = 220$. Chia $12$ số thành $3$ nhóm: $6$ số lẻ $\\{1;3;5;7;9;11\\}$, $3$ số chẵn không chia hết cho $4$ là $\\{2;6;10\\}$ và $3$ số chia hết cho $4$ là $\\{4;8;12\\}$. Xét biến cố đối $\\overline{A}$ (tích $3$ số không chia hết cho $4$): hoặc cả $3$ số đều lẻ ($C_6^3 = 20$ cách), hoặc $2$ số lẻ và $1$ số thuộc $\\{2;6;10\\}$ ($C_6^2 \\cdot C_3^1 = 45$ cách). Do đó $n(\\overline{A}) = 65 \\implies n(A) = 220 - 65 = 155$. Xác suất $P(A) = \\frac{155}{220} = \\frac{31}{44}$, suy ra $a = 31, b = 44 \\implies a + b = 75$.',
  },

  // ============================================================================
  // TRACK 2: HÌNH HỌC & HÌNH HỌC TỌA ĐỘ OXY (TOAN_HINH) — 32 CÂU
  // Chương HK1: 3, 4 (16 câu) | Chương HK2: 7, 10 (16 câu)
  // Bloom: 8 NB | 8 TH | 8 VD | 8 VDC
  // Format: 18 SINGLE_CHOICE | 7 TRUE_FALSE | 7 SHORT_ANSWER
  // ============================================================================

  // --- TOAN_HINH: NHẬN BIẾT (8 SINGLE_CHOICE) ---
  {
    id: 'g10-toan-hinh-01',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 3,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Giá trị lượng giác của hai góc bù nhau',
    trapTag: 'Nhầm dấu của sin và cos khi lấy góc bù 180° - α',
    title: 'Hệ thức lượng giác của hai góc bù nhau',
    question:
      'Với mọi góc $\\alpha$ thỏa mãn $0^\\circ < \\alpha < 180^\\circ$ ($\\alpha \\neq 90^\\circ$), khẳng định nào sau đây ĐÚNG?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\sin(180^\\circ - \\alpha) = -\\sin\\alpha$' },
      { key: 'B', content: '$\\cos(180^\\circ - \\alpha) = -\\cos\\alpha$' },
      { key: 'C', content: '$\\tan(180^\\circ - \\alpha) = \\tan\\alpha$' },
      { key: 'D', content: '$\\cos(180^\\circ - \\alpha) = \\cos\\alpha$' },
    ],
    correctChoice: 'B',
    explanation:
      'Với hai góc bù nhau $\\alpha$ và $180^\\circ - \\alpha$, ta có: $\\sin(180^\\circ - \\alpha) = \\sin\\alpha$, $\\cos(180^\\circ - \\alpha) = -\\cos\\alpha$, $\\tan(180^\\circ - \\alpha) = -\\tan\\alpha$. Do đó chỉ có B đúng.',
  },
  {
    id: 'g10-toan-hinh-02',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 3,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Công thức diện tích tam giác',
    trapTag: 'Quên hệ số 1/2 hoặc nhầm sin 30° với cos 30°',
    title: 'Tính diện tích tam giác biết hai cạnh và góc xen giữa',
    question:
      'Cho tam giác $ABC$ có $AB = 6$, $AC = 8$ và $\\widehat{A} = 30^\\circ$. Diện tích tam giác $ABC$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$12$' },
      { key: 'B', content: '$24$' },
      { key: 'C', content: '$12\\sqrt{3}$' },
      { key: 'D', content: '$48$' },
    ],
    correctChoice: 'A',
    explanation:
      'Áp dụng công thức diện tích tam giác: $S = \\frac{1}{2} AB \\cdot AC \\cdot \\sin A = \\frac{1}{2} \\cdot 6 \\cdot 8 \\cdot \\sin 30^\\circ = 24 \\cdot \\frac{1}{2} = 12$.',
  },
  {
    id: 'g10-toan-hinh-03',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 4,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Quy tắc hình bình hành và phép toán vectơ',
    trapTag: 'Nhầm đường chéo tổng với đường chéo hiệu hoặc đảo chiều vectơ bằng nhau',
    title: 'Nhận diện quy tắc hình bình hành của vectơ',
    question: 'Cho hình bình hành $ABCD$. Đẳng thức vectơ nào sau đây ĐÚNG?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\overrightarrow{AB} + \\overrightarrow{AD} = \\overrightarrow{BD}$' },
      { key: 'B', content: '$\\overrightarrow{AB} + \\overrightarrow{AD} = \\overrightarrow{AC}$' },
      { key: 'C', content: '$\\overrightarrow{AB} = \\overrightarrow{CD}$' },
      { key: 'D', content: '$\\overrightarrow{AB} - \\overrightarrow{AD} = \\overrightarrow{BD}$' },
    ],
    correctChoice: 'B',
    explanation:
      'Theo quy tắc hình bình hành, trong hình bình hành $ABCD$ ta có $\\overrightarrow{AB} + \\overrightarrow{AD} = \\overrightarrow{AC}$. Lưu ý $\\overrightarrow{AB} = \\overrightarrow{DC}$ và $\\overrightarrow{AB} - \\overrightarrow{AD} = \\overrightarrow{DB}$.',
  },
  {
    id: 'g10-toan-hinh-04',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 4,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Tọa độ trung điểm đoạn thẳng trong mặt phẳng Oxy',
    trapTag: 'Quên chia 2 hoặc lấy tọa độ B trừ tọa độ A như công thức vectơ',
    title: 'Tìm tọa độ trung điểm đoạn thẳng',
    question:
      'Trong mặt phẳng tọa độ $Oxy$, cho hai điểm $A(2; -3)$ và $B(6; 5)$. Tọa độ trung điểm $M$ của đoạn thẳng $AB$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$M(4; 1)$' },
      { key: 'B', content: '$M(4; 8)$' },
      { key: 'C', content: '$M(8; 2)$' },
      { key: 'D', content: '$M(2; 4)$' },
    ],
    correctChoice: 'A',
    explanation:
      'Tọa độ trung điểm $M$ của $AB$ là $x_M = \\frac{2 + 6}{2} = 4$ và $y_M = \\frac{-3 + 5}{2} = 1$. Vậy $M(4; 1)$.',
  },
  {
    id: 'g10-toan-hinh-05',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 7,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Vectơ pháp tuyến của đường thẳng',
    trapTag: 'Nhầm lẫn giữa vectơ pháp tuyến và vectơ chỉ phương của đường thẳng',
    title: 'Đọc vectơ pháp tuyến từ phương trình tổng quát đường thẳng',
    question:
      'Trong mặt phẳng tọa độ $Oxy$, đường thẳng $d: 3x - 2y + 5 = 0$ có một vectơ pháp tuyến là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\vec{n} = (3; 2)$' },
      { key: 'B', content: '$\\vec{n} = (2; 3)$' },
      { key: 'C', content: '$\\vec{n} = (3; -2)$' },
      { key: 'D', content: '$\\vec{n} = (-2; 3)$' },
    ],
    correctChoice: 'C',
    explanation:
      'Đường thẳng có phương trình tổng quát $ax + by + c = 0$ nhận $\\vec{n} = (a; b)$ làm một vectơ pháp tuyến. Với $3x - 2y + 5 = 0$, ta có $\\vec{n} = (3; -2)$.',
  },
  {
    id: 'g10-toan-hinh-06',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 7,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Phương trình đường tròn trong mặt phẳng Oxy',
    trapTag: 'Đọc sai dấu tọa độ tâm I hoặc quên lấy căn bậc hai của R^2',
    title: 'Xác định tâm và bán kính đường tròn',
    question:
      'Trong mặt phẳng $Oxy$, đường tròn $(C): (x + 2)^2 + (y - 5)^2 = 16$ có tâm $I$ và bán kính $R$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$I(2; -5),\\; R = 4$' },
      { key: 'B', content: '$I(-2; 5),\\; R = 4$' },
      { key: 'C', content: '$I(-2; 5),\\; R = 16$' },
      { key: 'D', content: '$I(2; -5),\\; R = 16$' },
    ],
    correctChoice: 'B',
    explanation:
      'Phương trình $(x - a)^2 + (y - b)^2 = R^2$ có tâm $I(a; b)$ và bán kính $R$. Ở đây $(x - (-2))^2 + (y - 5)^2 = 4^2$, nên $I(-2; 5)$ và $R = 4$.',
  },
  {
    id: 'g10-toan-hinh-07',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 10,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Các yếu tố cơ bản của Elip',
    trapTag: 'Nhầm tiêu cự 2c với nửa tiêu cự c hoặc độ dài trục lớn 2a',
    title: 'Tính tiêu cự của elip từ phương trình chính tắc',
    question:
      'Trong mặt phẳng $Oxy$, cho elip $(E): \\frac{x^2}{25} + \\frac{y^2}{9} = 1$. Tiêu cự của elip $(E)$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$4$' },
      { key: 'B', content: '$8$' },
      { key: 'C', content: '$10$' },
      { key: 'D', content: '$6$' },
    ],
    correctChoice: 'B',
    explanation:
      'Từ phương trình elip, ta có $a^2 = 25$, $b^2 = 9 \\implies c = \\sqrt{a^2 - b^2} = \\sqrt{25 - 9} = 4$. Tiêu cự của elip là $2c = 8$.',
  },
  {
    id: 'g10-toan-hinh-08',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 10,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Tiêu điểm của Parabol chính tắc',
    trapTag: 'Nhầm hoành độ tiêu điểm là p thay vì p/2',
    title: 'Tìm tọa độ tiêu điểm của parabol chính tắc',
    question:
      'Trong mặt phẳng $Oxy$, tọa độ tiêu điểm $F$ của parabol $(P): y^2 = 8x$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$F(4; 0)$' },
      { key: 'B', content: '$F(2; 0)$' },
      { key: 'C', content: '$F(0; 2)$' },
      { key: 'D', content: '$F(-2; 0)$' },
    ],
    correctChoice: 'B',
    explanation:
      'Parabol chính tắc $y^2 = 2px$ có tiêu điểm $F\\left(\\frac{p}{2}; 0\\right)$. Với $2p = 8 \\implies p = 4 \\implies \\frac{p}{2} = 2$, nên $F(2; 0)$.',
  },

  // --- TOAN_HINH: THÔNG HIỂU (5 SINGLE_CHOICE + 3 TRUE_FALSE) ---
  {
    id: 'g10-toan-hinh-09',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 3,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Định lí Côsin trong tam giác',
    trapTag: 'Đổi nhầm dấu trừ thành cộng trong công thức định lí Côsin hoặc quên lấy căn',
    title: 'Tính độ dài cạnh tam giác bằng định lí Côsin',
    question:
      'Cho tam giác $ABC$ có $AC = 5$, $AB = 8$ và $\\widehat{A} = 60^\\circ$. Độ dài cạnh $BC$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$7$' },
      { key: 'B', content: '$\\sqrt{129}$' },
      { key: 'C', content: '$\\sqrt{41}$' },
      { key: 'D', content: '$49$' },
    ],
    correctChoice: 'A',
    explanation:
      'Theo định lí Côsin: $BC^2 = AB^2 + AC^2 - 2AB \\cdot AC \\cdot \\cos A = 8^2 + 5^2 - 2 \\cdot 8 \\cdot 5 \\cdot \\frac{1}{2} = 64 + 25 - 40 = 49$. Suy ra $BC = 7$.',
  },
  {
    id: 'g10-toan-hinh-10',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 4,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Tích vô hướng và góc giữa hai vectơ theo tọa độ',
    trapTag: 'Quên chia cho tích độ dài hai vectơ khi tính cosin góc',
    title: 'Tính góc giữa hai vectơ trong mặt phẳng tọa độ',
    question:
      'Trong mặt phẳng $Oxy$, cho hai vectơ $\\vec{u} = (1; 3)$ và $\\vec{v} = (2; 1)$. Số đo góc giữa hai vectơ $\\vec{u}$ và $\\vec{v}$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$30^\\circ$' },
      { key: 'B', content: '$45^\\circ$' },
      { key: 'C', content: '$60^\\circ$' },
      { key: 'D', content: '$135^\\circ$' },
    ],
    correctChoice: 'B',
    explanation:
      'Ta có $\\vec{u} \\cdot \\vec{v} = 1 \\cdot 2 + 3 \\cdot 1 = 5$, $|\\vec{u}| = \\sqrt{1^2 + 3^2} = \\sqrt{10}$ và $|\\vec{v}| = \\sqrt{2^2 + 1^2} = \\sqrt{5}$. Do đó $\\cos(\\vec{u}, \\vec{v}) = \\frac{5}{\\sqrt{10} \\cdot \\sqrt{5}} = \\frac{5}{5\\sqrt{2}} = \\frac{\\sqrt{2}}{2}$, suy ra $(\\vec{u}, \\vec{v}) = 45^\\circ$.',
  },
  {
    id: 'g10-toan-hinh-11',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 7,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Khoảng cách từ một điểm đến một đường thẳng',
    trapTag: 'Quên dấu âm khi nhân -4 với tung độ -2 hoặc quên chia cho căn(a^2 + b^2)',
    title: 'Tính khoảng cách từ điểm đến đường thẳng',
    question:
      'Trong mặt phẳng $Oxy$, khoảng cách từ điểm $M(1; -2)$ đến đường thẳng $\\Delta: 3x - 4y + 4 = 0$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$3$' },
      { key: 'B', content: '$\\frac{7}{5}$' },
      { key: 'C', content: '$\\frac{11}{5}$' },
      { key: 'D', content: '$15$' },
    ],
    correctChoice: 'A',
    explanation:
      'Áp dụng công thức khoảng cách: $d(M, \\Delta) = \\frac{|3(1) - 4(-2) + 4|}{\\sqrt{3^2 + (-4)^2}} = \\frac{|3 + 8 + 4|}{5} = \\frac{15}{5} = 3$.',
  },
  {
    id: 'g10-toan-hinh-12',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 7,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Điều kiện để phương trình dạng khai triển là đường tròn',
    trapTag: 'Quên chia hệ số của x, y cho -2 trước khi tính a^2 + b^2 - c > 0',
    title: 'Tìm điều kiện tham số để phương trình là phương trình đường tròn',
    question:
      'Tìm tất cả các giá trị thực của tham số $m$ để phương trình $x^2 + y^2 - 4x + 2y + m = 0$ là phương trình của một đường tròn trong mặt phẳng $Oxy$.',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$m < 5$' },
      { key: 'B', content: '$m \\le 5$' },
      { key: 'C', content: '$m > 5$' },
      { key: 'D', content: '$m < 20$' },
    ],
    correctChoice: 'A',
    explanation:
      'Phương trình có dạng $x^2 + y^2 - 2ax - 2by + c = 0$ với $a = 2$, $b = -1$, $c = m$. Điều kiện để là đường tròn là $a^2 + b^2 - c > 0 \\iff 2^2 + (-1)^2 - m > 0 \\iff 5 - m > 0 \\iff m < 5$.',
  },
  {
    id: 'g10-toan-hinh-13',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 10,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Tiêu điểm của Hypebol chính tắc',
    trapTag: 'Dùng nhầm công thức c^2 = a^2 - b^2 của Elip thay vì c^2 = a^2 + b^2 của Hypebol',
    title: 'Tìm tọa độ hai tiêu điểm của hypebol chính tắc',
    question:
      'Trong mặt phẳng $Oxy$, tọa độ hai tiêu điểm của hypebol $(H): \\frac{x^2}{16} - \\frac{y^2}{9} = 1$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$F_1(-\\sqrt{7}; 0),\\; F_2(\\sqrt{7}; 0)$' },
      { key: 'B', content: '$F_1(-5; 0),\\; F_2(5; 0)$' },
      { key: 'C', content: '$F_1(-4; 0),\\; F_2(4; 0)$' },
      { key: 'D', content: '$F_1(0; -5),\\; F_2(0; 5)$' },
    ],
    correctChoice: 'B',
    explanation:
      'Hypebol $(H)$ có $a^2 = 16$, $b^2 = 9 \\implies c = \\sqrt{a^2 + b^2} = \\sqrt{16 + 9} = 5$. Hai tiêu điểm nằm trên trục hoành là $F_1(-5; 0)$ và $F_2(5; 0)$.',
  },
  {
    id: 'g10-toan-hinh-14',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 3,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Công thức Heron, bán kính nội tiếp và đường cao tam giác',
    trapTag: 'Nhầm công thức đường cao h_b = S/b thay vì 2S/b',
    title: 'Giải tam giác biết độ dài ba cạnh bằng hệ thức lượng',
    question:
      'Cho tam giác $ABC$ có độ dài ba cạnh $a = BC = 13$, $b = AC = 14$ và $c = AB = 15$. Xét tính đúng sai của các khẳng định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Diện tích tam giác $ABC$ bằng $84$.',
        isCorrect: true,
        explain:
          'Nửa chu vi $p = \\frac{13 + 14 + 15}{2} = 21$. Theo công thức Heron: $S = \\sqrt{21(21-13)(21-14)(21-15)} = \\sqrt{21 \\cdot 8 \\cdot 7 \\cdot 6} = \\sqrt{7056} = 84$.',
      },
      {
        subId: 'b',
        statement: 'Bán kính đường tròn nội tiếp tam giác $ABC$ bằng $4$.',
        isCorrect: true,
        explain: 'Ta có $S = p \\cdot r \\implies r = \\frac{S}{p} = \\frac{84}{21} = 4$.',
      },
      {
        subId: 'c',
        statement: 'Độ dài đường cao kẻ từ đỉnh $B$ của tam giác $ABC$ bằng $14$.',
        isCorrect: false,
        explain: 'Ta có $S = \\frac{1}{2} b \\cdot h_b \\implies h_b = \\frac{2S}{b} = \\frac{168}{14} = 12$.',
      },
      {
        subId: 'd',
        statement: 'Tam giác $ABC$ là tam giác nhọn.',
        isCorrect: true,
        explain:
          'Góc lớn nhất là $\\widehat{C}$ (đối diện cạnh lớn nhất $c = 15$). Vì $a^2 + b^2 = 169 + 196 = 365 > 225 = c^2$ nên $\\cos C > 0$, suy ra $\\widehat{C} < 90^\\circ$. Vậy $\\triangle ABC$ nhọn.',
      },
    ],
    explanation:
      'Với tam giác có ba cạnh $13, 14, 15$: $p = 21$, $S = 84$, $r = 4$, $h_b = 12$ và $a^2 + b^2 > c^2$ nên tam giác có ba góc đều nhọn.',
  },
  {
    id: 'g10-toan-hinh-15',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 4,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Tọa độ vectơ, trọng tâm và tính vuông góc trong Oxy',
    trapTag: 'Nhầm công thức tích vô hướng thành tổng các tích chéo hoặc sai dấu tọa độ vectơ',
    title: 'Khảo sát tính chất tam giác bằng phương pháp tọa độ vectơ',
    question:
      'Trong mặt phẳng tọa độ $Oxy$, cho tam giác $ABC$ có $A(1; -1)$, $B(4; 5)$ và $C(-5; 2)$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: '$\\overrightarrow{AB} = (3; 6)$ và độ dài cạnh $AB = 3\\sqrt{5}$.',
        isCorrect: true,
        explain:
          '$\\overrightarrow{AB} = (4 - 1; 5 - (-1)) = (3; 6) \\implies AB = \\sqrt{3^2 + 6^2} = \\sqrt{45} = 3\\sqrt{5}$.',
      },
      {
        subId: 'b',
        statement: 'Trọng tâm $G$ của tam giác $ABC$ có tọa độ là $G(0; 2)$.',
        isCorrect: true,
        explain:
          '$x_G = \\frac{1 + 4 + (-5)}{3} = 0$ và $y_G = \\frac{-1 + 5 + 2}{3} = 2$, nên $G(0; 2)$.',
      },
      {
        subId: 'c',
        statement: 'Tích vô hướng $\\overrightarrow{AB} \\cdot \\overrightarrow{AC} = 36$.',
        isCorrect: false,
        explain:
          'Ta có $\\overrightarrow{AC} = (-6; 3)$, suy ra $\\overrightarrow{AB} \\cdot \\overrightarrow{AC} = 3(-6) + 6(3) = -18 + 18 = 0$.',
      },
      {
        subId: 'd',
        statement: 'Tam giác $ABC$ là tam giác vuông cân tại $A$.',
        isCorrect: true,
        explain:
          'Vì $\\overrightarrow{AB} \\cdot \\overrightarrow{AC} = 0$ nên $AB \\perp AC$, đồng thời $AC = \\sqrt{(-6)^2 + 3^2} = 3\\sqrt{5} = AB$. Vậy $\\triangle ABC$ vuông cân tại $A$.',
      },
    ],
    explanation:
      'Tính tọa độ $\\overrightarrow{AB} = (3; 6)$, $\\overrightarrow{AC} = (-6; 3)$ để suy ra $AB = AC = 3\\sqrt{5}$, $AB \\perp AC$ và trọng tâm $G(0; 2)$.',
  },
  {
    id: 'g10-toan-hinh-16',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 10,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Định nghĩa và tính chất hình học của Elip',
    trapTag: 'Nhầm tổng khoảng cách MF1 + MF2 bằng a thay vì 2a',
    title: 'Phân tích các đặc trưng của đường Elip chính tắc',
    question:
      'Trong mặt phẳng $Oxy$, cho elip $(E): \\frac{x^2}{100} + \\frac{y^2}{36} = 1$. Xét tính đúng sai của các khẳng định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Độ dài trục lớn của elip $(E)$ bằng $20$ và độ dài trục nhỏ bằng $12$.',
        isCorrect: true,
        explain: 'Ta có $a^2 = 100 \\implies a = 10$ ($2a = 20$) và $b^2 = 36 \\implies b = 6$ ($2b = 12$).',
      },
      {
        subId: 'b',
        statement: 'Elip $(E)$ có hai tiêu điểm là $F_1(-8; 0)$ và $F_2(8; 0)$.',
        isCorrect: true,
        explain: 'Ta có $c = \\sqrt{a^2 - b^2} = \\sqrt{100 - 36} = 8$, nên $F_1(-8; 0)$ và $F_2(8; 0)$.',
      },
      {
        subId: 'c',
        statement: 'Với mọi điểm $M$ nằm trên $(E)$, ta luôn có $MF_1 + MF_2 = 10$.',
        isCorrect: false,
        explain: 'Theo định nghĩa elip, $MF_1 + MF_2 = 2a = 20$ (không phải $a = 10$).',
      },
      {
        subId: 'd',
        statement: 'Điểm $N(6; 4{,}8)$ nằm trên elip $(E)$.',
        isCorrect: true,
        explain:
          'Thay tọa độ $N$ vào phương trình $(E)$: $\\frac{6^2}{100} + \\frac{4{,}8^2}{36} = \\frac{36}{100} + \\frac{23{,}04}{36} = 0{,}36 + 0{,}64 = 1$, thỏa mãn.',
      },
    ],
    explanation:
      'Elip có $a = 10, b = 6, c = 8$, trục lớn $2a = 20$, trục nhỏ $2b = 12$, tiêu điểm $(\\pm 8; 0)$ và thỏa mãn $MF_1 + MF_2 = 20$.',
  },

  // --- TOAN_HINH: VẬN DỤNG (3 SINGLE_CHOICE + 3 TRUE_FALSE + 2 SHORT_ANSWER) ---
  {
    id: 'g10-toan-hinh-17',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 3,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Ứng dụng định lí Côsin đo khoảng cách gián tiếp',
    trapTag: 'Nhầm cos 120° = 1/2 thay vì -1/2',
    title: 'Đo khoảng cách giữa hai điểm qua hồ nước',
    question:
      'Để đo khoảng cách giữa hai điểm $A$ và $B$ nằm ở hai bờ một hồ nước, người ta chọn vị trí $C$ trên bờ sao cho đo được $CA = 30\\text{ m}$, $CB = 50\\text{ m}$ và góc $\\widehat{ACB} = 120^\\circ$. Khoảng cách $AB$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$70\\text{ m}$' },
      { key: 'B', content: '$10\\sqrt{19}\\text{ m}$' },
      { key: 'C', content: '$10\\sqrt{34}\\text{ m}$' },
      { key: 'D', content: '$80\\text{ m}$' },
    ],
    correctChoice: 'A',
    explanation:
      'Áp dụng định lí Côsin trong tam giác $ABC$: $AB^2 = CA^2 + CB^2 - 2CA \\cdot CB \\cdot \\cos 120^\\circ = 30^2 + 50^2 - 2 \\cdot 30 \\cdot 50 \\cdot \\left(-\\frac{1}{2}\\right) = 900 + 2500 + 1500 = 4900$. Suy ra $AB = 70\\text{ m}$.',
  },
  {
    id: 'g10-toan-hinh-18',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 7,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Phương trình tiếp tuyến đường tròn tại một điểm',
    trapTag: 'Nhầm vectơ IM là vectơ chỉ phương thay vì vectơ pháp tuyến của tiếp tuyến',
    title: 'Viết phương trình tiếp tuyến của đường tròn tại điểm thuộc đường tròn',
    question:
      'Trong mặt phẳng $Oxy$, phương trình tiếp tuyến của đường tròn $(C): (x - 1)^2 + (y + 2)^2 = 25$ tại điểm $M(4; 2)$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$3x + 4y - 20 = 0$' },
      { key: 'B', content: '$4x - 3y - 10 = 0$' },
      { key: 'C', content: '$3x + 4y + 20 = 0$' },
      { key: 'D', content: '$3x - 4y - 4 = 0$' },
    ],
    correctChoice: 'A',
    explanation:
      'Đường tròn $(C)$ có tâm $I(1; -2)$ và $M(4; 2) \\in (C)$ vì $(4-1)^2 + (2+2)^2 = 25$. Tiếp tuyến tại $M$ đi qua $M(4; 2)$ và nhận $\\overrightarrow{IM} = (3; 4)$ làm vectơ pháp tuyến, nên có phương trình $3(x - 4) + 4(y - 2) = 0 \\iff 3x + 4y - 20 = 0$.',
  },
  {
    id: 'g10-toan-hinh-19',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 10,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Lập phương trình chính tắc của Elip',
    trapTag: 'Nhầm tung độ giao điểm trục Oy là nửa trục lớn a thay vì nửa trục nhỏ b',
    title: 'Lập phương trình chính tắc Elip biết tiêu điểm và điểm trên trục tung',
    question:
      'Trong mặt phẳng $Oxy$, phương trình chính tắc của elip $(E)$ có một tiêu điểm là $F_2(3; 0)$ và đi qua điểm $M(0; 4)$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\frac{x^2}{25} + \\frac{y^2}{16} = 1$' },
      { key: 'B', content: '$\\frac{x^2}{16} + \\frac{y^2}{7} = 1$' },
      { key: 'C', content: '$\\frac{x^2}{25} + \\frac{y^2}{9} = 1$' },
      { key: 'D', content: '$\\frac{x^2}{16} + \\frac{y^2}{9} = 1$' },
    ],
    correctChoice: 'A',
    explanation:
      'Tiêu điểm $F_2(3; 0) \\implies c = 3$. Vì $M(0; 4) \\in (E)$ nên $\\frac{0^2}{a^2} + \\frac{4^2}{b^2} = 1 \\implies b^2 = 16$. Suy ra $a^2 = b^2 + c^2 = 16 + 9 = 25$. Vậy $(E): \\frac{x^2}{25} + \\frac{y^2}{16} = 1$.',
  },
  {
    id: 'g10-toan-hinh-20',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 3,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Định lí Sin, Côsin và công thức đường trung tuyến',
    trapTag: 'Quên hệ số 1/2 trong công thức diện tích hoặc sai mẫu số khi tính trung tuyến',
    title: 'Tính các yếu tố cạnh, trung tuyến và bán kính ngoại tiếp tam giác',
    question:
      'Cho tam giác $ABC$ có $AB = 6$, $AC = 10$ và $\\widehat{A} = 60^\\circ$. Gọi $M$ là trung điểm của cạnh $BC$. Xét tính đúng sai của các khẳng định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Độ dài cạnh $BC = 2\\sqrt{19}$.',
        isCorrect: true,
        explain:
          '$BC^2 = 6^2 + 10^2 - 2 \\cdot 6 \\cdot 10 \\cdot \\cos 60^\\circ = 36 + 100 - 60 = 76 \\implies BC = 2\\sqrt{19}$.',
      },
      {
        subId: 'b',
        statement: 'Diện tích tam giác $ABC$ bằng $30\\sqrt{3}$.',
        isCorrect: false,
        explain:
          '$S = \\frac{1}{2} \\cdot 6 \\cdot 10 \\cdot \\sin 60^\\circ = 30 \\cdot \\frac{\\sqrt{3}}{2} = 15\\sqrt{3}$.',
      },
      {
        subId: 'c',
        statement: 'Độ dài đường trung tuyến $AM$ bằng $7$.',
        isCorrect: true,
        explain:
          '$AM^2 = \\frac{2(AB^2 + AC^2) - BC^2}{4} = \\frac{2(36 + 100) - 76}{4} = \\frac{196}{4} = 49 \\implies AM = 7$.',
      },
      {
        subId: 'd',
        statement: 'Bán kính đường tròn ngoại tiếp tam giác $ABC$ bằng $\\frac{2\\sqrt{57}}{3}$.',
        isCorrect: true,
        explain:
          'Theo định lí Sin: $R = \\frac{BC}{2\\sin A} = \\frac{2\\sqrt{19}}{2 \\cdot \\frac{\\sqrt{3}}{2}} = \\frac{2\\sqrt{19}}{\\sqrt{3}} = \\frac{2\\sqrt{57}}{3}$.',
      },
    ],
    explanation:
      'Lần lượt áp dụng định lí Côsin, công thức diện tích, công thức đường trung tuyến và định lí Sin để kiểm chứng cả bốn phát biểu.',
  },
  {
    id: 'g10-toan-hinh-21',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Phân tích vectơ và tích vô hướng trong hình phẳng',
    trapTag: 'Sai dấu khi phân tích vectơ BM theo AB và AD',
    title: 'Tính tích vô hướng và độ dài vectơ trong hình chữ nhật',
    question:
      'Cho hình chữ nhật $ABCD$ có $AB = 4$, $AD = 3$. Gọi $M$ là trung điểm của cạnh $CD$. Xét tính đúng sai của các khẳng định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: '$\\overrightarrow{AB} \\cdot \\overrightarrow{AC} = 16$.',
        isCorrect: true,
        explain:
          '$\\overrightarrow{AB} \\cdot \\overrightarrow{AC} = \\overrightarrow{AB} \\cdot (\\overrightarrow{AB} + \\overrightarrow{AD}) = AB^2 + 0 = 4^2 = 16$.',
      },
      {
        subId: 'b',
        statement: '$\\overrightarrow{AM} = \\frac{1}{2}\\overrightarrow{AB} + \\overrightarrow{AD}$.',
        isCorrect: true,
        explain:
          'Vì $M$ là trung điểm $CD$ và $\\overrightarrow{DC} = \\overrightarrow{AB}$ nên $\\overrightarrow{AM} = \\overrightarrow{AD} + \\overrightarrow{DM} = \\overrightarrow{AD} + \\frac{1}{2}\\overrightarrow{AB}$.',
      },
      {
        subId: 'c',
        statement: '$\\overrightarrow{AM} \\cdot \\overrightarrow{BM} = 13$.',
        isCorrect: false,
        explain:
          'Ta có $\\overrightarrow{BM} = \\overrightarrow{BC} + \\overrightarrow{CM} = \\overrightarrow{AD} - \\frac{1}{2}\\overrightarrow{AB}$. Do $\\overrightarrow{AB} \\perp \\overrightarrow{AD}$ nên $\\overrightarrow{AM} \\cdot \\overrightarrow{BM} = AD^2 - \\frac{1}{4}AB^2 = 9 - 4 = 5$.',
      },
      {
        subId: 'd',
        statement: '$|\\overrightarrow{AM} + \\overrightarrow{BM}| = 6$.',
        isCorrect: true,
        explain:
          '$\\overrightarrow{AM} + \\overrightarrow{BM} = \\left(\\frac{1}{2}\\overrightarrow{AB} + \\overrightarrow{AD}\\right) + \\left(-\\frac{1}{2}\\overrightarrow{AB} + \\overrightarrow{AD}\\right) = 2\\overrightarrow{AD}$, nên độ dài bằng $2AD = 6$.',
      },
    ],
    explanation:
      'Phân tích mọi vectơ theo hai vectơ vuông góc $\\overrightarrow{AB}$ và $\\overrightarrow{AD}$ (với $\\overrightarrow{AB} \\cdot \\overrightarrow{AD} = 0$) giúp tính nhanh mọi tích vô hướng và độ dài.',
  },
  {
    id: 'g10-toan-hinh-22',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 7,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Vị trí tương đối giữa đường thẳng và đường tròn',
    trapTag: 'Quên nhân 2 khi tính độ dài dây cung AB từ nửa dây cung',
    title: 'Khảo sát giao điểm và dây cung của đường thẳng với đường tròn',
    question:
      'Trong mặt phẳng $Oxy$, cho đường tròn $(C): (x - 2)^2 + (y - 1)^2 = 25$ và đường thẳng $d: 3x + 4y - 25 = 0$. Xét tính đúng sai của các khẳng định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Đường tròn $(C)$ có tâm $I(2; 1)$ và bán kính $R = 5$.',
        isCorrect: true,
        explain: 'Từ phương trình chính tắc $(x-2)^2 + (y-1)^2 = 5^2$, ta đọc được tâm $I(2; 1)$ và bán kính $R = 5$.',
      },
      {
        subId: 'b',
        statement: 'Khoảng cách từ tâm $I$ đến đường thẳng $d$ bằng $3$.',
        isCorrect: true,
        explain:
          '$d(I, d) = \\frac{|3(2) + 4(1) - 25|}{\\sqrt{3^2 + 4^2}} = \\frac{|-15|}{5} = 3$.',
      },
      {
        subId: 'c',
        statement:
          'Đường thẳng $d$ cắt đường tròn $(C)$ tại hai điểm phân biệt $A, B$ với độ dài dây cung $AB = 4$.',
        isCorrect: false,
        explain:
          'Vì $d(I, d) = 3 < R = 5$ nên $d$ cắt $(C)$ tại hai điểm $A, B$, với $AB = 2\\sqrt{R^2 - d^2} = 2\\sqrt{25 - 9} = 8$ (không phải $4$).',
      },
      {
        subId: 'd',
        statement: 'Diện tích tam giác $IAB$ bằng $12$.',
        isCorrect: true,
        explain:
          'Đường cao của $\\triangle IAB$ hạ từ $I$ chính là $d(I, d) = 3$, nên $S_{\\triangle IAB} = \\frac{1}{2} \\cdot 3 \\cdot 8 = 12$.',
      },
    ],
    explanation:
      'Tính khoảng cách $d(I, d) = 3 < R = 5$, suy ra nửa dây cung bằng $\\sqrt{5^2 - 3^2} = 4$, dây cung $AB = 8$ và $S_{\\triangle IAB} = 12$.',
  },
  {
    id: 'g10-toan-hinh-23',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Ứng dụng tích vô hướng tìm tọa độ điểm thỏa điều kiện vuông góc',
    trapTag: 'Đặt sai tọa độ điểm thuộc trục Ox thành (0; y) thay vì (x; 0)',
    title: 'Tìm điểm trên trục hoành để tam giác vuông tại đỉnh cho trước',
    question:
      'Trong mặt phẳng tọa độ $Oxy$, cho hai điểm $A(1; 2)$ và $B(5; 4)$. Tìm hoành độ của điểm $M$ nằm trên trục hoành $Ox$ sao cho tam giác $MAB$ vuông tại $A$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '2',
    explanation:
      'Vì $M \\in Ox$ nên $M(x; 0)$. Ta có $\\overrightarrow{AM} = (x - 1; -2)$ và $\\overrightarrow{AB} = (4; 2)$. Tam giác $MAB$ vuông tại $A \\iff \\overrightarrow{AM} \\cdot \\overrightarrow{AB} = 0 \\iff 4(x - 1) + 2(-2) = 0 \\iff 4x - 8 = 0 \\iff x = 2$ (khi đó $A, B, M$ không thẳng hàng).',
  },
  {
    id: 'g10-toan-hinh-24',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 10,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Ứng dụng thực tế của đường Parabol',
    trapTag: 'Tính chiều dài bảng hiệu bằng x thay vì 2x hoặc nhầm khoảng cách từ đỉnh với khoảng cách từ mặt đất',
    title: 'Tính chiều dài bảng hiệu treo trên cổng chào hình parabol',
    question:
      'Một cổng chào có hình dạng là một cung parabol với chiều cao từ đỉnh cổng đến mặt đất là $8\\text{ m}$ và khoảng cách giữa hai chân cổng trên mặt đất là $8\\text{ m}$. Người ta treo một bảng hiệu nằm ngang cách mặt đất $6\\text{ m}$ sao cho hai đầu bảng hiệu chạm đúng vào hai nhánh của cổng parabol. Tính chiều dài (đơn vị: mét) của bảng hiệu đó.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '4',
    explanation:
      'Chọn hệ trục $Oxy$ sao cho gốc $O$ là trung điểm đoạn nối hai chân cổng, trục $Ox$ nằm trên mặt đất và trục $Oy$ đi qua đỉnh cổng $(0; 8)$. Phương trình parabol có dạng $y = ax^2 + 8$. Vì cổng đi qua chân cổng $(4; 0)$ nên $16a + 8 = 0 \\implies a = -\\frac{1}{2}$, suy ra $y = -\\frac{1}{2}x^2 + 8$. Tại độ cao $y = 6$: $-\\frac{1}{2}x^2 + 8 = 6 \\iff x^2 = 4 \\iff x = \\pm 2$. Vậy chiều dài bảng hiệu là $2 - (-2) = 4\\text{ m}$.',
  },

  // --- TOAN_HINH: VẬN DỤNG CAO (2 SINGLE_CHOICE + 1 TRUE_FALSE + 5 SHORT_ANSWER) ---
  {
    id: 'g10-toan-hinh-25',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Cực trị độ dài tổng vectơ bằng phương pháp tâm tỉ cự',
    trapTag: 'Quên nhân hệ số tổng trọng số (1 + 2 + 3 = 6) sau khi tìm khoảng cách nhỏ nhất MI',
    title: 'Tìm GTNN của độ dài tổ hợp vectơ khi điểm M chạy trên trục Ox',
    question:
      'Trong mặt phẳng tọa độ $Oxy$, cho ba điểm $A(0; 2)$, $B(3; 5)$ và $C(4; 2)$. Khi điểm $M$ di động trên trục hoành $Ox$, giá trị nhỏ nhất của biểu thức $T = |\\overrightarrow{MA} + 2\\overrightarrow{MB} + 3\\overrightarrow{MC}|$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$18$' },
      { key: 'B', content: '$3$' },
      { key: 'C', content: '$6\\sqrt{2}$' },
      { key: 'D', content: '$12$' },
    ],
    correctChoice: 'A',
    explanation:
      'Gọi $I$ là điểm thỏa mãn $\\overrightarrow{IA} + 2\\overrightarrow{IB} + 3\\overrightarrow{IC} = \\vec{0}$. Tọa độ điểm $I$ là $x_I = \\frac{0 + 2(3) + 3(4)}{6} = 3$, $y_I = \\frac{2 + 2(5) + 3(2)}{6} = 3$, suy ra $I(3; 3)$. Khi đó $T = |6\\overrightarrow{MI}| = 6MI$. Do $M \\in Ox$, $MI$ nhỏ nhất khi $M$ là hình chiếu của $I$ lên $Ox$, tức $M(3; 0)$, với $MI_{\\min} = |y_I| = 3$. Vậy $T_{\\min} = 6 \\cdot 3 = 18$.',
  },
  {
    id: 'g10-toan-hinh-26',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 7,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Cực trị độ dài dây cung đường tròn đi qua điểm bên trong',
    trapTag: 'Nhầm điều kiện dây cung ngắn nhất (vuông góc IA) với dây cung dài nhất (đi qua tâm I)',
    title: 'Viết phương trình đường thẳng cắt đường tròn theo dây cung ngắn nhất',
    question:
      'Trong mặt phẳng $Oxy$, cho đường tròn $(C): (x - 1)^2 + (y - 2)^2 = 10$ và điểm $A(3; 3)$. Đường thẳng $\\Delta$ đi qua $A$ và cắt $(C)$ tại hai điểm $M, N$ sao cho dây cung $MN$ có độ dài ngắn nhất. Phương trình của đường thẳng $\\Delta$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$2x + y - 9 = 0$' },
      { key: 'B', content: '$x - 2y + 3 = 0$' },
      { key: 'C', content: '$2x - y - 3 = 0$' },
      { key: 'D', content: '$x + 2y - 9 = 0$' },
    ],
    correctChoice: 'A',
    explanation:
      'Đường tròn $(C)$ có tâm $I(1; 2)$, bán kính $R = \\sqrt{10}$. Ta có $IA^2 = (3-1)^2 + (3-2)^2 = 5 < R^2$ nên $A$ nằm bên trong $(C)$. Độ dài dây cung $MN = 2\\sqrt{R^2 - d(I, \\Delta)^2}$ đạt nhỏ nhất khi $d(I, \\Delta)$ lớn nhất. Vì $A \\in \\Delta$ nên $d(I, \\Delta) \\le IA$, dấu bằng xảy ra khi $\\Delta \\perp IA$ tại $A$. Khi đó $\\Delta$ đi qua $A(3; 3)$ và có vectơ pháp tuyến $\\overrightarrow{IA} = (2; 1)$, nên phương trình là $2(x - 3) + 1(y - 3) = 0 \\iff 2x + y - 9 = 0$.',
  },
  {
    id: 'g10-toan-hinh-27',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 3,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Bài toán thực tế hàng hải ứng dụng hệ thức lượng trong tam giác',
    trapTag: 'Quên nhân vận tốc với thời gian di chuyển 2 giờ hoặc quên chia 2 khi tính diện tích',
    title: 'Phân tích chuyển động hai tàu thủy bằng định lí Côsin',
    question:
      'Hai tàu thủy cùng xuất phát từ cảng $O$ lúc $8\\text{ giờ}$. Tàu thứ nhất chạy thẳng theo hướng Đông với vận tốc $15\\text{ km/h}$; tàu thứ hai chạy thẳng theo hướng tạo với hướng Đông một góc $60^\\circ$ về phía Bắc với vận tốc $24\\text{ km/h}$. Gọi $A, B$ lần lượt là vị trí của tàu thứ nhất và tàu thứ hai lúc $10\\text{ giờ}$. Xét tính đúng sai của các khẳng định sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement:
          'Lúc $10\\text{ giờ}$, tàu thứ nhất cách cảng $30\\text{ km}$ và tàu thứ hai cách cảng $48\\text{ km}$.',
        isCorrect: true,
        explain:
          'Thời gian di chuyển là $10 - 8 = 2\\text{ giờ}$. Do đó $OA = 15 \\cdot 2 = 30\\text{ km}$ và $OB = 24 \\cdot 2 = 48\\text{ km}$.',
      },
      {
        subId: 'b',
        statement: 'Khoảng cách giữa hai tàu lúc $10\\text{ giờ}$ bằng $42\\text{ km}$.',
        isCorrect: true,
        explain:
          'Áp dụng định lí Côsin cho $\\triangle OAB$ với $\\widehat{AOB} = 60^\\circ$: $AB^2 = 30^2 + 48^2 - 2 \\cdot 30 \\cdot 48 \\cdot \\frac{1}{2} = 900 + 2304 - 1440 = 1764 \\implies AB = 42\\text{ km}$.',
      },
      {
        subId: 'c',
        statement: 'Diện tích tam giác $OAB$ bằng $720\\sqrt{3}\\text{ km}^2$.',
        isCorrect: false,
        explain:
          '$S_{\\triangle OAB} = \\frac{1}{2} \\cdot 30 \\cdot 48 \\cdot \\sin 60^\\circ = 720 \\cdot \\frac{\\sqrt{3}}{2} = 360\\sqrt{3}\\text{ km}^2$.',
      },
      {
        subId: 'd',
        statement:
          'Nếu hai tàu giữ nguyên vận tốc và hướng đi thì đến $11\\text{ giờ}$, khoảng cách giữa hai tàu là $63\\text{ km}$.',
        isCorrect: true,
        explain:
          'Vì $\\widehat{AOB} = 60^\\circ$ không đổi và $OA, OB$ tỉ lệ thuận với thời gian $t$, nên khoảng cách giữa hai tàu sau $t$ giờ là $21t\\text{ km}$. Lúc $11\\text{ giờ}$ ($t = 3$), khoảng cách là $21 \\cdot 3 = 63\\text{ km}$.',
      },
    ],
    explanation:
      'Tại $t = 2\\text{ giờ}$, $OA = 30\\text{ km}$, $OB = 48\\text{ km}$, $\\widehat{AOB} = 60^\\circ$ nên $AB = 42\\text{ km}$ và $S_{\\triangle OAB} = 360\\sqrt{3}\\text{ km}^2$. Do đồng dạng theo thời gian, tại $t = 3\\text{ giờ}$ khoảng cách là $63\\text{ km}$.',
  },
  {
    id: 'g10-toan-hinh-28',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 3,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Đo chiều cao vật thể không tới được chân bằng hai góc nâng',
    trapTag: 'Nhầm tam giác cân DAB hoặc làm tròn sai chữ số thập phân',
    title: 'Tính chiều cao tòa tháp từ hai vị trí đo góc nâng',
    question:
      'Một người đứng trên mặt đất phẳng quan sát đỉnh $D$ của một tòa tháp thẳng đứng $CD$ (chân tháp là $C$). Từ vị trí $A$, người đó đo được góc nâng nhìn lên đỉnh tháp là $\\widehat{DAC} = 30^\\circ$. Đi thẳng về phía chân tháp một đoạn $AB = 40\\text{ m}$ (với $A, B, C$ thẳng hàng và $B$ nằm giữa $A, C$), người đó đo được góc nâng là $\\widehat{DBC} = 60^\\circ$. Tính chiều cao $CD$ của tòa tháp (đơn vị: mét, bỏ qua chiều cao mắt người quan sát, làm tròn kết quả đến hàng phần mười).',
    defaultPoints: 0.5,
    shortAnswerCorrect: '34.6',
    explanation:
      'Trong $\\triangle DAB$, góc ngoài $\\widehat{DBC} = 60^\\circ$ bằng tổng hai góc trong không kề nên $\\widehat{ADB} = 60^\\circ - 30^\\circ = 30^\\circ = \\widehat{DAB}$. Do đó $\\triangle DAB$ cân tại $B$, suy ra $BD = AB = 40\\text{ m}$. Trong tam giác vuông $BCD$ (vuông tại $C$), ta có $CD = BD \\cdot \\sin 60^\\circ = 40 \\cdot \\frac{\\sqrt{3}}{2} = 20\\sqrt{3} \\approx 34{,}64\\text{ m}$. Làm tròn đến hàng phần mười được $34.6$.',
  },
  {
    id: 'g10-toan-hinh-29',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Cực trị tổng bình phương độ dài bằng tích vô hướng và trọng tâm',
    trapTag: 'Quên cộng phần hằng số GA^2 + GB^2 + GC^2 khi thu gọn biểu thức',
    title: 'Tìm GTNN của tổng bình phương khoảng cách đến ba đỉnh tam giác',
    question:
      'Trong mặt phẳng tọa độ $Oxy$, cho tam giác $ABC$ với $A(1; 1)$, $B(5; 0)$ và $C(3; 5)$. Tìm giá trị nhỏ nhất của biểu thức $P = MA^2 + MB^2 + MC^2$ khi điểm $M$ di động trên trục tung $Oy$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '49',
    explanation:
      'Trọng tâm $G$ của $\\triangle ABC$ có tọa độ $G\\left(\\frac{1+5+3}{3}; \\frac{1+0+5}{3}\\right) = (3; 2)$. Chèn điểm $G$ và dùng $\\overrightarrow{GA} + \\overrightarrow{GB} + \\overrightarrow{GC} = \\vec{0}$, ta được $P = 3MG^2 + GA^2 + GB^2 + GC^2$. Ta tính $GA^2 = (-2)^2 + (-1)^2 = 5$, $GB^2 = 2^2 + (-2)^2 = 8$, $GC^2 = 0^2 + 3^2 = 9$, tổng bằng $22$. Với $M(0; y) \\in Oy$, ta có $MG^2 = (0 - 3)^2 + (y - 2)^2 = 9 + (y - 2)^2 \\ge 9$, đạt nhỏ nhất bằng $9$ khi $y = 2$. Vậy $P_{\\min} = 3 \\cdot 9 + 22 = 49$.',
  },
  {
    id: 'g10-toan-hinh-30',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 7,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Cực trị khoảng cách từ điểm trên đường tròn đến đường thẳng',
    trapTag: 'Trừ bán kính R thay vì cộng bán kính R khi tìm khoảng cách lớn nhất',
    title: 'Tìm khoảng cách lớn nhất từ điểm trên đường tròn đến đường thẳng',
    question:
      'Trong mặt phẳng $Oxy$, cho đường tròn $(C): x^2 + y^2 - 6x + 8y + 21 = 0$ và đường thẳng $\\Delta: 3x - 4y + 15 = 0$. Khi điểm $M$ di động trên đường tròn $(C)$, khoảng cách lớn nhất từ $M$ đến đường thẳng $\\Delta$ bằng bao nhiêu?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '10',
    explanation:
      'Đường tròn $(C)$ có tâm $I(3; -4)$ và bán kính $R = \\sqrt{3^2 + (-4)^2 - 21} = \\sqrt{4} = 2$. Khoảng cách từ tâm $I$ đến $\\Delta$ là $d(I, \\Delta) = \\frac{|3(3) - 4(-4) + 15|}{\\sqrt{3^2 + (-4)^2}} = \\frac{|9 + 16 + 15|}{5} = \\frac{40}{5} = 8$. Vì $d(I, \\Delta) > R$ nên $\\Delta$ không cắt $(C)$. Khoảng cách lớn nhất từ điểm $M \\in (C)$ đến $\\Delta$ là $d_{\\max} = d(I, \\Delta) + R = 8 + 2 = 10$.',
  },
  {
    id: 'g10-toan-hinh-31',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 10,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Diện tích tam giác tiêu điểm vuông trên Elip',
    trapTag: 'Nhầm diện tích tam giác MF1F2 bằng 2b^2 hoặc nhầm hệ thức (MF1 + MF2)^2 với MF1^2 + MF2^2',
    title: 'Tính diện tích tam giác MF1F2 vuông tại M với M thuộc Elip',
    question:
      'Trong mặt phẳng $Oxy$, cho elip $(E): \\frac{x^2}{25} + \\frac{y^2}{9} = 1$ có hai tiêu điểm $F_1, F_2$. Biết điểm $M$ nằm trên elip $(E)$ sao cho $\\widehat{F_1MF_2} = 90^\\circ$. Tính diện tích tam giác $MF_1F_2$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '9',
    explanation:
      'Từ phương trình $(E)$, ta có $a = 5$, $b = 3$ và $c = \\sqrt{a^2 - b^2} = 4$ (lưu ý $c > b$ nên tồn tại điểm $M$ thỏa mãn). Theo định nghĩa elip, $MF_1 + MF_2 = 2a = 10$. Vì $\\triangle MF_1F_2$ vuông tại $M$ nên $MF_1^2 + MF_2^2 = F_1F_2^2 = (2c)^2 = 64$. Do đó $2MF_1 \\cdot MF_2 = (MF_1 + MF_2)^2 - (MF_1^2 + MF_2^2) = 100 - 64 = 36 \\implies MF_1 \\cdot MF_2 = 18$. Diện tích tam giác là $S_{\\triangle MF_1F_2} = \\frac{1}{2} MF_1 \\cdot MF_2 = 9$.',
  },
  {
    id: 'g10-toan-hinh-32',
    subject: 'toan-hoc',
    grade: 10,
    chapterId: 10,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Ứng dụng thực tế của Hypebol trong kiến trúc công nghiệp',
    trapTag: 'Nhầm lẫn giữa bán kính và đường kính của mặt cắt tháp làm mát',
    title: 'Tính đường kính đáy tháp làm mát có mặt cắt hình Hypebol',
    question:
      'Một tháp làm mát của nhà máy nhiệt điện có mặt cắt đứng là một phần của hai nhánh hypebol có phương trình chính tắc $\\frac{x^2}{a^2} - \\frac{y^2}{b^2} = 1$ (đơn vị: mét), trong đó trục $Ox$ đi qua nơi hẹp nhất (eo tháp). Biết eo tháp có đường kính $60\\text{ m}$, miệng đỉnh tháp nằm cao hơn eo tháp $45\\text{ m}$ và có đường kính $75\\text{ m}$, còn đáy tháp nằm thấp hơn eo tháp $80\\text{ m}$. Tính đường kính (đơn vị: mét) của đáy tháp làm mát.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '100',
    explanation:
      'Nơi hẹp nhất (tại $y = 0$) có đường kính $60\\text{ m}$ nên bán kính eo tháp là $a = 30\\text{ m}$. Tại miệng đỉnh tháp ($y = 45$), bán kính là $x = \\frac{75}{2} = 37{,}5\\text{ m}$. Thay $(37{,}5; 45)$ vào phương trình hypebol: $\\frac{37{,}5^2}{30^2} - \\frac{45^2}{b^2} = 1 \\iff \\frac{25}{16} - 1 = \\frac{45^2}{b^2} \\iff \\frac{9}{16} = \\frac{45^2}{b^2} \\implies b = 60$. Tại đáy tháp ($y = -80$): $\\frac{x^2}{30^2} = 1 + \\frac{(-80)^2}{60^2} = 1 + \\frac{16}{9} = \\frac{25}{9} \\implies |x| = 30 \\cdot \\frac{5}{3} = 50\\text{ m}$. Vậy đường kính đáy tháp là $2 \\cdot 50 = 100\\text{ m}$.',
  },
];
