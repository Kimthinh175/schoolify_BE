import { BloomLevel, QuestionFormat } from '@prisma/client';
import { ExamBankSeedItem } from './grade-seed.types';

export const GRADE11_TOAN_SEED_ITEMS: ExamBankSeedItem[] = [
  // =========================================================================
  // PHẦN 1: TOÁN SỐ & GIẢI TÍCH LỚP 11 (32 CÂU: g11-toan-so-01 .. 32)
  // Chương HK1: 1, 2, 3, 5 | Chương HK2: 6, 8, 9
  // =========================================================================

  // --- NHẬN BIẾT (8 SINGLE_CHOICE) ---
  {
    id: 'g11-toan-so-01',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Tập xác định hàm số lượng giác',
    trapTag: 'Nhầm chu kì k2pi thay vì kpi của hàm tang',
    title: 'Tìm tập xác định của hàm số y = tan(x - pi/3)',
    question:
      'Tập xác định của hàm số $y = \\tan\\left(x - \\frac{\\pi}{3}\\right)$ là:',
    defaultPoints: 0.25,
    choices: [
      {
        key: 'A',
        content:
          '$\\mathbb{R} \\setminus \\left\\{\\frac{5\\pi}{6} + k\\pi \\mid k \\in \\mathbb{Z}\\right\\}$',
      },
      {
        key: 'B',
        content:
          '$\\mathbb{R} \\setminus \\left\\{\\frac{5\\pi}{6} + k2\\pi \\mid k \\in \\mathbb{Z}\\right\\}$',
      },
      {
        key: 'C',
        content:
          '$\\mathbb{R} \\setminus \\left\\{\\frac{\\pi}{6} + k\\pi \\mid k \\in \\mathbb{Z}\\right\\}$',
      },
      {
        key: 'D',
        content:
          '$\\mathbb{R} \\setminus \\left\\{\\frac{\\pi}{3} + k\\pi \\mid k \\in \\mathbb{Z}\\right\\}$',
      },
    ],
    correctChoice: 'A',
    explanation:
      'Hàm số xác định khi $\\cos\\left(x - \\frac{\\pi}{3}\\right) \\neq 0 \\Leftrightarrow x - \\frac{\\pi}{3} \\neq \\frac{\\pi}{2} + k\\pi \\Leftrightarrow x \\neq \\frac{5\\pi}{6} + k\\pi\\ (k \\in \\mathbb{Z})$. Chọn A.',
  },
  {
    id: 'g11-toan-so-02',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Phương trình lượng giác cơ bản',
    trapTag: 'Nhầm công thức nghiệm cos x = m với sin x = m',
    title: 'Giải phương trình lượng giác cơ bản cos x = căn 3 trên 2',
    question:
      'Tất cả các nghiệm của phương trình $\\cos x = \\frac{\\sqrt{3}}{2}$ là:',
    defaultPoints: 0.25,
    choices: [
      {
        key: 'A',
        content: '$x = \\pm \\frac{\\pi}{6} + k\\pi\\ (k \\in \\mathbb{Z})$',
      },
      {
        key: 'B',
        content: '$x = \\pm \\frac{\\pi}{6} + k2\\pi\\ (k \\in \\mathbb{Z})$',
      },
      {
        key: 'C',
        content: '$x = \\pm \\frac{\\pi}{3} + k2\\pi\\ (k \\in \\mathbb{Z})$',
      },
      {
        key: 'D',
        content:
          '$x = \\frac{\\pi}{6} + k2\\pi$ và $x = \\frac{5\\pi}{6} + k2\\pi\\ (k \\in \\mathbb{Z})$',
      },
    ],
    correctChoice: 'B',
    explanation:
      'Ta có $\\cos x = \\frac{\\sqrt{3}}{2} = \\cos\\frac{\\pi}{6} \\Leftrightarrow x = \\pm \\frac{\\pi}{6} + k2\\pi\\ (k \\in \\mathbb{Z})$. Chọn B.',
  },
  {
    id: 'g11-toan-so-03',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 2,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Số hạng tổng quát cấp số cộng',
    trapTag: 'Thay nhầm n thay vì n - 1 trong u_n = u_1 + (n-1)d',
    title: 'Tính số hạng thứ 10 của cấp số cộng',
    question:
      'Cho cấp số cộng $(u_n)$ có số hạng đầu $u_1 = 3$ và công sai $d = -2$. Số hạng $u_{10}$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$-17$' },
      { key: 'B', content: '$-13$' },
      { key: 'C', content: '$-15$' },
      { key: 'D', content: '$21$' },
    ],
    correctChoice: 'C',
    explanation:
      'Áp dụng công thức $u_n = u_1 + (n - 1)d$, ta có $u_{10} = u_1 + 9d = 3 + 9 \\cdot (-2) = -15$. Chọn C.',
  },
  {
    id: 'g11-toan-so-04',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 3,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Mẫu số liệu ghép nhóm',
    trapTag: 'Nhầm giá trị đại diện với đầu mút trái hoặc độ dài nhóm',
    title: 'Xác định giá trị đại diện và độ dài nhóm',
    question:
      'Trong một mẫu số liệu ghép nhóm, nhóm $[20; 30)$ có giá trị đại diện $c$ và độ dài nhóm $h$ lần lượt là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$c = 25$ và $h = 10$' },
      { key: 'B', content: '$c = 20$ và $h = 10$' },
      { key: 'C', content: '$c = 25$ và $h = 25$' },
      { key: 'D', content: '$c = 30$ và $h = 10$' },
    ],
    correctChoice: 'A',
    explanation:
      'Nhóm $[u_i; u_{i+1}) = [20; 30)$ có giá trị đại diện $c = \\frac{20 + 30}{2} = 25$ và độ dài nhóm $h = 30 - 20 = 10$. Chọn A.',
  },
  {
    id: 'g11-toan-so-05',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Giới hạn của dãy số',
    trapTag: 'Lấy tỉ số hai hệ số tự do thay vì hệ số bậc cao nhất',
    title: 'Tính giới hạn dãy số dạng phân thức bậc nhất',
    question:
      'Giá trị của giới hạn $L = \\lim \\frac{4n - 3}{2n + 5}$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$-\\frac{3}{5}$' },
      { key: 'B', content: '$2$' },
      { key: 'C', content: '$4$' },
      { key: 'D', content: '$\\frac{1}{2}$' },
    ],
    correctChoice: 'B',
    explanation:
      'Chia cả tử và mẫu cho $n$: $L = \\lim \\frac{4 - \\frac{3}{n}}{2 + \\frac{5}{n}} = \\frac{4}{2} = 2$. Chọn B.',
  },
  {
    id: 'g11-toan-so-06',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 6,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Tính chất lũy thừa và lôgarit',
    trapTag: 'Nhân hai số mũ thay vì cộng hai số mũ khi nhân cùng cơ số',
    title: 'Rút gọn biểu thức lôgarit cơ bản',
    question:
      'Với mọi số thực dương $a \\neq 1$, giá trị của biểu thức $P = \\log_a\\left(a^3 \\cdot \\sqrt{a}\\right)$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\frac{3}{2}$' },
      { key: 'B', content: '$6$' },
      { key: 'C', content: '$\\frac{5}{2}$' },
      { key: 'D', content: '$\\frac{7}{2}$' },
    ],
    correctChoice: 'D',
    explanation:
      'Ta có $a^3 \\cdot \\sqrt{a} = a^3 \\cdot a^{\\frac{1}{2}} = a^{3 + \\frac{1}{2}} = a^{\\frac{7}{2}}$, suy ra $P = \\log_a\\left(a^{\\frac{7}{2}}\\right) = \\frac{7}{2}$. Chọn D.',
  },
  {
    id: 'g11-toan-so-07',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 8,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Quy tắc cộng xác suất cho hai biến cố xung khắc',
    trapTag: 'Nhầm biến cố xung khắc với biến cố độc lập rồi nhân hoặc trừ P(A)P(B)',
    title: 'Tính xác suất hợp của hai biến cố xung khắc',
    question:
      'Cho $A$ và $B$ là hai biến cố xung khắc với $P(A) = 0{,}35$ và $P(B) = 0{,}4$. Xác suất của biến cố hợp $P(A \\cup B)$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$0{,}14$' },
      { key: 'B', content: '$0{,}75$' },
      { key: 'C', content: '$0{,}61$' },
      { key: 'D', content: '$0{,}05$' },
    ],
    correctChoice: 'B',
    explanation:
      'Vì $A$ và $B$ xung khắc nên $P(A \\cap B) = 0$, do đó $P(A \\cup B) = P(A) + P(B) = 0{,}35 + 0{,}4 = 0{,}75$. Chọn B.',
  },
  {
    id: 'g11-toan-so-08',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 9,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Quy tắc tính đạo hàm đa thức',
    trapTag: 'Quên đạo hàm của hằng số bằng 0 hoặc quên nhân hệ số mũ',
    title: 'Tính đạo hàm hàm đa thức bậc bốn',
    question:
      'Đạo hàm của hàm số $y = x^4 - 3x^2 + 5x - 7$ trên $\\mathbb{R}$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: "$y' = 4x^3 - 6x + 5$" },
      { key: 'B', content: "$y' = 4x^3 - 3x + 5$" },
      { key: 'C', content: "$y' = x^3 - 6x + 5$" },
      { key: 'D', content: "$y' = 4x^3 - 6x - 7$" },
    ],
    correctChoice: 'A',
    explanation:
      "Áp dụng quy tắc $(x^n)' = n x^{n-1}$ và $(C)' = 0$, ta được $y' = 4x^3 - 3 \\cdot 2x + 5 - 0 = 4x^3 - 6x + 5$. Chọn A.",
  },

  // --- THÔNG HIỂU (5 SINGLE_CHOICE, 3 TRUE_FALSE) ---
  {
    id: 'g11-toan-so-09',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 2,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Tổng n số hạng đầu của cấp số nhân',
    trapTag: 'Quên chia cho (q - 1) hoặc nhầm với số hạng thứ 5',
    title: 'Tính tổng 5 số hạng đầu của cấp số nhân',
    question:
      'Cho cấp số nhân $(u_n)$ có $u_1 = 2$ và công bội $q = 3$. Tổng 5 số hạng đầu tiên $S_5$ của cấp số nhân đó bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$162$' },
      { key: 'B', content: '$242$' },
      { key: 'C', content: '$244$' },
      { key: 'D', content: '$484$' },
    ],
    correctChoice: 'B',
    explanation:
      'Ta có $S_5 = u_1 \\cdot \\frac{q^5 - 1}{q - 1} = 2 \\cdot \\frac{3^5 - 1}{3 - 1} = 243 - 1 = 242$. Chọn B.',
  },
  {
    id: 'g11-toan-so-10',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Giới hạn hàm số dạng 0/0',
    trapTag: 'Phân tích sai dấu nhân tử của tam thức bậc hai',
    title: 'Khử dạng vô định 0/0 bằng phân tích đa thức',
    question:
      'Tính giới hạn $I = \\lim_{x \\to 2} \\frac{x^2 - 5x + 6}{x - 2}$.',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$1$' },
      { key: 'B', content: '$0$' },
      { key: 'C', content: '$-1$' },
      { key: 'D', content: '$-5$' },
    ],
    correctChoice: 'C',
    explanation:
      'Phân tích tử thức $x^2 - 5x + 6 = (x - 2)(x - 3)$. Khi $x \\to 2$, ta có $I = \\lim_{x \\to 2}(x - 3) = 2 - 3 = -1$. Chọn C.',
  },
  {
    id: 'g11-toan-so-11',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 6,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Phương trình lôgarit cơ bản',
    trapTag: 'Tính nhầm 2^3 thành 2*3 = 6',
    title: 'Giải phương trình lôgarit cơ bản log_2(2x - 3) = 3',
    question:
      'Nghiệm của phương trình $\\log_2(2x - 3) = 3$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$x = \\frac{9}{2}$' },
      { key: 'B', content: '$x = 6$' },
      { key: 'C', content: '$x = \\frac{11}{2}$' },
      { key: 'D', content: '$x = \\frac{5}{2}$' },
    ],
    correctChoice: 'C',
    explanation:
      'Điều kiện $2x - 3 > 0 \\Leftrightarrow x > \\frac{3}{2}$. Phương trình tương đương $2x - 3 = 2^3 = 8 \\Leftrightarrow 2x = 11 \\Leftrightarrow x = \\frac{11}{2}$ (thỏa mãn). Chọn C.',
  },
  {
    id: 'g11-toan-so-12',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 8,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Quy tắc nhân và cộng xác suất cho hai biến cố độc lập',
    trapTag: 'Cộng trực tiếp P(A) + P(B) vượt quá 1 mà quên trừ P(A giao B)',
    title: 'Xác suất có ít nhất một người ném bóng trúng rổ',
    question:
      'Hai bạn An và Bình độc lập nhau cùng ném bóng vào rổ. Xác suất ném trúng rổ của An là $0{,}6$ và của Bình là $0{,}7$. Xác suất để có ít nhất một bạn ném trúng rổ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$0{,}42$' },
      { key: 'B', content: '$0{,}88$' },
      { key: 'C', content: '$0{,}12$' },
      { key: 'D', content: '$0{,}94$' },
    ],
    correctChoice: 'B',
    explanation:
      'Gọi $A, B$ lần lượt là biến cố An, Bình ném trúng rổ. Do $A, B$ độc lập nên $P(A \\cup B) = P(A) + P(B) - P(A)P(B) = 0{,}6 + 0{,}7 - 0{,}6 \\cdot 0{,}7 = 0{,}88$. Chọn B.',
  },
  {
    id: 'g11-toan-so-13',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 9,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Đạo hàm hàm phân thức bậc nhất trên bậc nhất và hệ số góc tiếp tuyến',
    trapTag: 'Tính sai định thức ad - bc thành ad + bc',
    title: 'Tìm hệ số góc tiếp tuyến của đồ thị hàm phân thức',
    question:
      'Cho hàm số $y = \\frac{2x + 1}{x - 1}$. Hệ số góc của tiếp tuyến với đồ thị hàm số tại điểm có hoành độ $x_0 = 2$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$3$' },
      { key: 'B', content: '$-1$' },
      { key: 'C', content: '$-3$' },
      { key: 'D', content: '$5$' },
    ],
    correctChoice: 'C',
    explanation:
      "Ta có $y' = \\frac{2 \\cdot (-1) - 1 \\cdot 1}{(x - 1)^2} = \\frac{-3}{(x - 1)^2}$. Hệ số góc tiếp tuyến tại $x_0 = 2$ là $k = y'(2) = \\frac{-3}{(2 - 1)^2} = -3$. Chọn C.",
  },
  {
    id: 'g11-toan-so-14',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Tính chất hàm số lượng giác',
    trapTag: 'Nhầm chu kì hàm sin là pi và đếm sai số nghiệm trên đoạn [0; 2pi]',
    title: 'Khảo sát tập giá trị, chu kì và nghiệm của hàm số lượng giác',
    question:
      'Cho hàm số $f(x) = 2\\sin\\left(x - \\frac{\\pi}{6}\\right) + 1$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Tập giá trị của hàm số $f(x)$ là $[-1; 3]$.',
        isCorrect: true,
        explain:
          'Vì $-1 \\le \\sin\\left(x - \\frac{\\pi}{6}\\right) \\le 1$ nên $-2 + 1 \\le f(x) \\le 2 + 1 \\Leftrightarrow -1 \\le f(x) \\le 3$.',
      },
      {
        subId: 'b',
        statement: 'Hàm số $f(x)$ tuần hoàn với chu kì $T = \\pi$.',
        isCorrect: false,
        explain:
          'Hàm số $y = A\\sin(ax + b) + c$ có chu kì $T = \\frac{2\\pi}{|a|} = 2\\pi$, không phải $\\pi$.',
      },
      {
        subId: 'c',
        statement: 'Giá trị của hàm số tại $x = \\frac{\\pi}{3}$ là $f\\left(\\frac{\\pi}{3}\\right) = 2$.',
        isCorrect: true,
        explain:
          'Ta có $f\\left(\\frac{\\pi}{3}\\right) = 2\\sin\\left(\\frac{\\pi}{3} - \\frac{\\pi}{6}\\right) + 1 = 2\\sin\\frac{\\pi}{6} + 1 = 2 \\cdot \\frac{1}{2} + 1 = 2$.',
      },
      {
        subId: 'd',
        statement: 'Trên đoạn $[0; 2\\pi]$, phương trình $f(x) = 1$ có đúng $3$ nghiệm.',
        isCorrect: false,
        explain:
          '$f(x) = 1 \\Leftrightarrow \\sin\\left(x - \\frac{\\pi}{6}\\right) = 0 \\Leftrightarrow x = \\frac{\\pi}{6} + k\\pi$. Trên $[0; 2\\pi]$ chỉ có $2$ nghiệm là $\\frac{\\pi}{6}$ và $\\frac{7\\pi}{6}$.',
      },
    ],
    explanation:
      'Hàm $f(x) = 2\\sin(x - \\pi/6) + 1$ có tập giá trị $[-1; 3]$, chu kì $2\\pi$, $f(\\pi/3) = 2$, và $f(x) = 1$ có đúng 2 nghiệm trên $[0; 2\\pi]$. Đáp án: a) Đúng, b) Sai, c) Đúng, d) Sai.',
  },
  {
    id: 'g11-toan-so-15',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 2,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Cấp số cộng: tìm u1, d, un và Sn',
    trapTag: 'Trừ sai chỉ số khi tìm công sai d từ hai số hạng',
    title: 'Xác định các yếu tố của cấp số cộng từ u2 và u5',
    question:
      'Cho cấp số cộng $(u_n)$ thỏa mãn $u_2 = 7$ và $u_5 = 16$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Công sai của cấp số cộng là $d = 3$.',
        isCorrect: true,
        explain: 'Ta có $u_5 - u_2 = 3d \\Rightarrow 3d = 16 - 7 = 9 \\Rightarrow d = 3$.',
      },
      {
        subId: 'b',
        statement: 'Số hạng đầu tiên của cấp số cộng là $u_1 = 5$.',
        isCorrect: false,
        explain: '$u_1 = u_2 - d = 7 - 3 = 4$, không phải $5$.',
      },
      {
        subId: 'c',
        statement: 'Số hạng thứ $10$ của cấp số cộng là $u_{10} = 31$.',
        isCorrect: true,
        explain: '$u_{10} = u_1 + 9d = 4 + 9 \\cdot 3 = 31$.',
      },
      {
        subId: 'd',
        statement: 'Tổng $10$ số hạng đầu tiên của cấp số cộng là $S_{10} = 175$.',
        isCorrect: true,
        explain: '$S_{10} = \\frac{10(u_1 + u_{10})}{2} = 5(4 + 31) = 175$.',
      },
    ],
    explanation:
      'Từ $u_5 - u_2 = 3d = 9 \\Rightarrow d = 3$, suy ra $u_1 = 4$, $u_{10} = 31$ và $S_{10} = 175$. Đáp án: a) Đúng, b) Sai, c) Đúng, d) Đúng.',
  },
  {
    id: 'g11-toan-so-16',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 3,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Số trung bình, trung vị và mốt của mẫu số liệu ghép nhóm',
    trapTag: 'Nhầm nhóm chứa trung vị và tính sai công thức mốt',
    title: 'Phân tích bảng phân bố tần số thời gian tự học của 40 học sinh',
    question:
      'Thời gian tự học mỗi ngày (đơn vị: phút) của các học sinh lớp 11A được thống kê như sau: nhóm $[20; 40)$ có $6$ em, $[40; 60)$ có $10$ em, $[60; 80)$ có $14$ em, $[80; 100)$ có $8$ em, $[100; 120)$ có $2$ em. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Cỡ mẫu của bảng số liệu trên là $n = 40$.',
        isCorrect: true,
        explain: 'Tổng số học sinh là $n = 6 + 10 + 14 + 8 + 2 = 40$.',
      },
      {
        subId: 'b',
        statement: 'Số trung bình của mẫu số liệu ghép nhóm là $\\bar{x} = 65$ phút.',
        isCorrect: true,
        explain:
          'Các giá trị đại diện là $30, 50, 70, 90, 110$. Ta có $\\bar{x} = \\frac{6\\cdot 30 + 10\\cdot 50 + 14\\cdot 70 + 8\\cdot 90 + 2\\cdot 110}{40} = \\frac{2600}{40} = 65$.',
      },
      {
        subId: 'c',
        statement: 'Nhóm chứa trung vị của mẫu số liệu là $[40; 60)$.',
        isCorrect: false,
        explain:
          'Ta có $\\frac{n}{2} = 20$. Tần số tích lũy đến nhóm $[40; 60)$ là $6 + 10 = 16 < 20$, đến nhóm $[60; 80)$ là $30 \\ge 20$. Vậy nhóm chứa trung vị là $[60; 80)$.',
      },
      {
        subId: 'd',
        statement: 'Mốt của mẫu số liệu ghép nhóm là $M_o = 68$ phút.',
        isCorrect: true,
        explain:
          'Nhóm chứa mốt là $[60; 80)$ (tần số lớn nhất là $14$). Suy ra $M_o = 60 + \\frac{14 - 10}{(14 - 10) + (14 - 8)} \\cdot 20 = 60 + \\frac{4}{10} \\cdot 20 = 68$.',
      },
    ],
    explanation:
      'Cỡ mẫu $n = 40$, $\\bar{x} = 65$, nhóm chứa trung vị là $[60; 80)$ và $M_o = 68$. Đáp án: a) Đúng, b) Đúng, c) Sai, d) Đúng.',
  },

  // --- VẬN DỤNG (3 SINGLE_CHOICE, 3 TRUE_FALSE, 2 SHORT_ANSWER) ---
  {
    id: 'g11-toan-so-17',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Công thức nhân đôi và dấu giá trị lượng giác',
    trapTag: 'Quên xét dấu âm của cos alpha trên góc phần tư thứ II',
    title: 'Tính sin 2alpha khi biết sin alpha và góc phần tư thứ II',
    question:
      'Cho $\\sin\\alpha = \\frac{3}{5}$ với $\\frac{\\pi}{2} < \\alpha < \\pi$. Giá trị của $\\sin 2\\alpha$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\frac{24}{25}$' },
      { key: 'B', content: '$-\\frac{24}{25}$' },
      { key: 'C', content: '$-\\frac{7}{25}$' },
      { key: 'D', content: '$\\frac{7}{25}$' },
    ],
    correctChoice: 'B',
    explanation:
      'Vì $\\frac{\\pi}{2} < \\alpha < \\pi$ nên $\\cos\\alpha < 0$, suy ra $\\cos\\alpha = -\\sqrt{1 - \\sin^2\\alpha} = -\\sqrt{1 - \\frac{9}{25}} = -\\frac{4}{5}$. Khi đó $\\sin 2\\alpha = 2\\sin\\alpha\\cos\\alpha = 2 \\cdot \\frac{3}{5} \\cdot \\left(-\\frac{4}{5}\\right) = -\\frac{24}{25}$. Chọn B.',
  },
  {
    id: 'g11-toan-so-18',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 3,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Trung vị của mẫu số liệu ghép nhóm',
    trapTag: 'Dùng nhầm tần số của nhóm trước thay vì tần số tích lũy C',
    title: 'Tính trung vị chiều cao 50 cây giống',
    question:
      'Kết quả đo chiều cao (đơn vị: cm) của $50$ cây giống được cho như sau: $[10; 20)$ có $8$ cây; $[20; 30)$ có $12$ cây; $[30; 40)$ có $20$ cây; $[40; 50)$ có $10$ cây. Trung vị $M_e$ của mẫu số liệu ghép nhóm trên bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$32{,}5$' },
      { key: 'B', content: '$35$' },
      { key: 'C', content: '$32$' },
      { key: 'D', content: '$31{,}25$' },
    ],
    correctChoice: 'A',
    explanation:
      'Ta có $n = 50 \\Rightarrow \\frac{n}{2} = 25$. Tần số tích lũy lần lượt là $8; 20; 40; 50$, nên nhóm chứa trung vị là $[30; 40)$ với $u_m = 30$, $C = 20$, $n_m = 20$, độ dài $h = 10$. Vậy $M_e = 30 + \\frac{25 - 20}{20} \\cdot 10 = 32{,}5$. Chọn A.',
  },
  {
    id: 'g11-toan-so-19',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Hàm số liên tục tại một điểm',
    trapTag: 'Nhân liên hợp thiếu hệ số mẫu khi khử căn',
    title: 'Tìm tham số m để hàm số chứa căn liên tục tại x = 1',
    question:
      'Tìm giá trị của tham số thực $m$ để hàm số $f(x) = \\begin{cases} \\dfrac{\\sqrt{x + 3} - 2}{x - 1} & \\text{khi } x \\neq 1 \\\\ 2m - \\dfrac{3}{4} & \\text{khi } x = 1 \\end{cases}$ liên tục tại $x_0 = 1$.',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$m = 1$' },
      { key: 'B', content: '$m = \\frac{1}{2}$' },
      { key: 'C', content: '$m = -\\frac{1}{4}$' },
      { key: 'D', content: '$m = \\frac{1}{4}$' },
    ],
    correctChoice: 'B',
    explanation:
      'Ta có $\\lim_{x \\to 1} f(x) = \\lim_{x \\to 1} \\frac{x + 3 - 4}{(x - 1)(\\sqrt{x + 3} + 2)} = \\lim_{x \\to 1} \\frac{1}{\\sqrt{x + 3} + 2} = \\frac{1}{4}$. Để hàm số liên tục tại $x_0 = 1$ thì $f(1) = \\frac{1}{4} \\Leftrightarrow 2m - \\frac{3}{4} = \\frac{1}{4} \\Leftrightarrow m = \\frac{1}{2}$. Chọn B.',
  },
  {
    id: 'g11-toan-so-20',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Giới hạn một bên và giới hạn vô cực chứa căn thức',
    trapTag: 'Quên đặt dấu trừ khi đưa x ra khỏi căn bậc hai với x tiến tới âm vô cực',
    title: 'Đánh giá các giới hạn một bên và giới hạn vô cực',
    question:
      'Xét hai hàm số $f(x) = \\frac{2x - 1}{x - 3}$ và $g(x) = \\sqrt{4x^2 + 4x + 5} + 2x$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: '$\\lim_{x \\to 3^+} f(x) = +\\infty$.',
        isCorrect: true,
        explain:
          'Khi $x \\to 3^+$, tử thức $2x - 1 \\to 5 > 0$ và mẫu thức $x - 3 \\to 0^+$, do đó $\\lim_{x \\to 3^+} f(x) = +\\infty$.',
      },
      {
        subId: 'b',
        statement: '$\\lim_{x \\to -\\infty} f(x) = 2$.',
        isCorrect: true,
        explain:
          '$\\lim_{x \\to -\\infty} \\frac{2x - 1}{x - 3} = \\lim_{x \\to -\\infty} \\frac{2 - \\frac{1}{x}}{1 - \\frac{3}{x}} = 2$.',
      },
      {
        subId: 'c',
        statement: '$\\lim_{x \\to -\\infty} g(x) = 1$.',
        isCorrect: false,
        explain:
          'Nhân liên hợp: $g(x) = \\frac{4x + 5}{\\sqrt{4x^2 + 4x + 5} - 2x}$. Vì $x \\to -\\infty$ nên $\\sqrt{x^2} = -x$, suy ra $\\lim_{x \\to -\\infty} g(x) = \\lim_{x \\to -\\infty} \\frac{4 + \\frac{5}{x}}{-\\sqrt{4 + \\frac{4}{x} + \\frac{5}{x^2}} - 2} = \\frac{4}{-4} = -1$.',
      },
      {
        subId: 'd',
        statement: '$\\lim_{x \\to +\\infty} g(x) = +\\infty$.',
        isCorrect: true,
        explain:
          'Khi $x \\to +\\infty$, cả $\\sqrt{4x^2 + 4x + 5}$ và $2x$ đều tiến tới $+\\infty$ nên tổng tiến tới $+\\infty$.',
      },
    ],
    explanation:
      'Khi $x \\to -\\infty$ phải chú ý $\\sqrt{x^2} = -x$, do đó $\\lim_{x \\to -\\infty} g(x) = -1$. Đáp án: a) Đúng, b) Đúng, c) Sai, d) Đúng.',
  },
  {
    id: 'g11-toan-so-21',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Phương trình mũ và bất phương trình lôgarit',
    trapTag: 'Quên đổi chiều bất đẳng thức với cơ số 1/2 hoặc lấy luôn đầu mút x = 1',
    title: 'Giải phương trình mũ bậc hai và bất phương trình lôgarit cơ số nhỏ hơn 1',
    question:
      'Xét phương trình $4^x - 5 \\cdot 2^x + 4 = 0\\ (1)$ và bất phương trình $\\log_{\\frac{1}{2}}(x - 1) \\ge -2\\ (2)$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Phương trình $(1)$ có hai nghiệm phân biệt là $x = 0$ và $x = 2$.',
        isCorrect: true,
        explain:
          'Đặt $t = 2^x > 0$, ta có $t^2 - 5t + 4 = 0 \\Leftrightarrow t = 1$ hoặc $t = 4$, suy ra $x = 0$ hoặc $x = 2$.',
      },
      {
        subId: 'b',
        statement: 'Điều kiện xác định của bất phương trình $(2)$ là $x \\ge 1$.',
        isCorrect: false,
        explain: 'Biểu thức dưới dấu lôgarit phải dương hẳn: $x - 1 > 0 \\Leftrightarrow x > 1$.',
      },
      {
        subId: 'c',
        statement: 'Tập nghiệm của bất phương trình $(2)$ là $(1; 5]$.',
        isCorrect: true,
        explain:
          'Do cơ số $\\frac{1}{2} \\in (0; 1)$ nên $(2) \\Leftrightarrow 0 < x - 1 \\le \\left(\\frac{1}{2}\\right)^{-2} = 4 \\Leftrightarrow 1 < x \\le 5$.',
      },
      {
        subId: 'd',
        statement: 'Bất phương trình $(2)$ có đúng $5$ nghiệm nguyên.',
        isCorrect: false,
        explain: 'Các nghiệm nguyên thuộc $(1; 5]$ là $2, 3, 4, 5$, có đúng $4$ nghiệm nguyên.',
      },
    ],
    explanation:
      'Phương trình (1) có nghiệm $x \\in \\{0; 2\\}$. Bất phương trình (2) có tập nghiệm $(1; 5]$ nên có 4 nghiệm nguyên. Đáp án: a) Đúng, b) Sai, c) Đúng, d) Sai.',
  },
  {
    id: 'g11-toan-so-22',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 9,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Đạo hàm cấp 1, cấp 2 và phương trình tiếp tuyến',
    trapTag: 'Nhầm giá trị đạo hàm cấp hai hoặc quên cộng tung độ tiếp điểm y0',
    title: 'Khảo sát đạo hàm và tiếp tuyến của đồ thị hàm bậc ba',
    question:
      'Cho hàm số $y = x^3 - 3x^2 + 2$ có đồ thị $(C)$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: "Đạo hàm cấp một của hàm số là $y' = 3x^2 - 6x$.",
        isCorrect: true,
        explain: "Ta có $y' = (x^3)' - 3(x^2)' + (2)' = 3x^2 - 6x$.",
      },
      {
        subId: 'b',
        statement: "Tập nghiệm của bất phương trình $y' \\le 0$ là đoạn $[0; 2]$.",
        isCorrect: true,
        explain: "$y' \\le 0 \\Leftrightarrow 3x(x - 2) \\le 0 \\Leftrightarrow 0 \\le x \\le 2$.",
      },
      {
        subId: 'c',
        statement: "Đạo hàm cấp hai của hàm số thỏa mãn $y''(2) = 12$.",
        isCorrect: false,
        explain: "$y'' = 6x - 6$, do đó $y''(2) = 6 \\cdot 2 - 6 = 6 \\neq 12$.",
      },
      {
        subId: 'd',
        statement:
          'Phương trình tiếp tuyến của $(C)$ tại điểm có hoành độ $x_0 = 3$ là $y = 9x - 25$.',
        isCorrect: true,
        explain:
          "Tại $x_0 = 3$: $y(3) = 27 - 27 + 2 = 2$ và $y'(3) = 27 - 18 = 9$. Tiếp tuyến là $y = 9(x - 3) + 2 = 9x - 25$.",
      },
    ],
    explanation:
      "Với $y = x^3 - 3x^2 + 2$ ta có $y' = 3x^2 - 6x$, $y'' = 6x - 6$ nên $y''(2) = 6$; tiếp tuyến tại $x_0 = 3$ là $y = 9x - 25$. Đáp án: a) Đúng, b) Đúng, c) Sai, d) Đúng.",
  },
  {
    id: 'g11-toan-so-23',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 2,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Ứng dụng thực tế của cấp số cộng',
    trapTag: 'Nhầm công thức tổng Sn với số ghế của hàng cuối cùng u20',
    title: 'Tính tổng số ghế trong nhà hát lập thành cấp số cộng',
    question:
      'Một nhà hát có $20$ hàng ghế. Hàng thứ nhất có $15$ ghế và kể từ hàng thứ hai, mỗi hàng sau có nhiều hơn hàng ngay trước nó $3$ ghế. Hỏi nhà hát đó có tổng cộng bao nhiêu ghế?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '870',
    explanation:
      'Số ghế của các hàng lập thành cấp số cộng với $u_1 = 15$, công sai $d = 3$ và $n = 20$. Tổng số ghế là $S_{20} = \\frac{20}{2}\\bigl[2 \\cdot 15 + (20 - 1) \\cdot 3\\bigr] = 10 \\cdot (30 + 57) = 870$.',
  },
  {
    id: 'g11-toan-so-24',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 8,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Quy tắc nhân và cộng xác suất cho 3 biến cố độc lập',
    trapTag: 'Chỉ tính một trường hợp mà quên cộng đủ 3 trường hợp 2 trúng 1 trượt',
    title: 'Tính xác suất có đúng 2 trong 3 xạ thủ bắn trúng bia',
    question:
      'Ba xạ thủ độc lập nhau cùng bắn vào một bia, mỗi người bắn $1$ viên đạn. Xác suất bắn trúng bia của từng người lần lượt là $0{,}5$; $0{,}6$ và $0{,}8$. Tính xác suất để có đúng $2$ xạ thủ bắn trúng bia.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '0.46',
    explanation:
      'Gọi $A_1, A_2, A_3$ lần lượt là biến cố xạ thủ thứ nhất, thứ hai, thứ ba bắn trúng bia. Do độc lập nên xác suất có đúng 2 xạ thủ bắn trúng là $P = P(A_1)P(A_2)P(\\overline{A_3}) + P(A_1)P(\\overline{A_2})P(A_3) + P(\\overline{A_1})P(A_2)P(A_3) = 0{,}5\\cdot 0{,}6\\cdot 0{,}2 + 0{,}5\\cdot 0{,}4\\cdot 0{,}8 + 0{,}5\\cdot 0{,}6\\cdot 0{,}8 = 0{,}06 + 0{,}16 + 0{,}24 = 0{,}46$.',
  },

  // --- VẬN DỤNG CAO (2 SINGLE_CHOICE, 1 TRUE_FALSE, 5 SHORT_ANSWER) ---
  {
    id: 'g11-toan-so-25',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 2,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Tổng cấp số nhân lùi vô hạn ứng dụng hình học',
    trapTag: 'Dùng tỉ số cạnh căn 2 / 2 thay vì tỉ số diện tích 1/2',
    title: 'Tổng diện tích dãy vô hạn các hình vuông nội tiếp liên tiếp',
    question:
      'Cho dãy vô hạn các hình vuông $H_1, H_2, \\dots, H_n, \\dots$ sao cho $H_1$ có cạnh bằng $4\\text{ cm}$, và với mọi $n \\ge 1$, bốn đỉnh của $H_{n+1}$ là trung điểm bốn cạnh của $H_n$. Tổng diện tích $S = S_1 + S_2 + \\dots + S_n + \\dots$ của tất cả các hình vuông đó bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$24\\text{ cm}^2$' },
      { key: 'B', content: '$32\\text{ cm}^2$' },
      { key: 'C', content: '$48\\text{ cm}^2$' },
      { key: 'D', content: '$64\\text{ cm}^2$' },
    ],
    correctChoice: 'B',
    explanation:
      'Diện tích hình vuông đầu tiên là $S_1 = 4^2 = 16\\text{ cm}^2$. Vì cạnh của $H_{n+1}$ bằng $\\frac{\\sqrt{2}}{2}$ cạnh của $H_n$ nên $S_{n+1} = \\frac{1}{2}S_n$. Đây là cấp số nhân lùi vô hạn với $q = \\frac{1}{2}$, do đó $S = \\frac{S_1}{1 - q} = \\frac{16}{1 - \\frac{1}{2}} = 32\\text{ cm}^2$. Chọn B.',
  },
  {
    id: 'g11-toan-so-26',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Phương trình mũ chứa tham số quy về bậc hai',
    trapTag: 'Chỉ xét Delta > 0 mà quên điều kiện hai nghiệm t đều dương (S > 0, P > 0)',
    title: 'Đếm số giá trị nguyên của m để phương trình mũ có hai nghiệm thực phân biệt',
    question:
      'Có bao nhiêu giá trị nguyên của tham số $m \\in [-10; 10]$ để phương trình $9^x - 2(m + 1)3^x + 3m + 7 = 0$ có hai nghiệm thực phân biệt?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$6$' },
      { key: 'B', content: '$7$' },
      { key: 'C', content: '$8$' },
      { key: 'D', content: '$14$' },
    ],
    correctChoice: 'B',
    explanation:
      'Đặt $t = 3^x > 0$, phương trình trở thành $t^2 - 2(m + 1)t + 3m + 7 = 0\\ (*)$. Để phương trình ban đầu có hai nghiệm thực phân biệt thì $(*)$ phải có hai nghiệm dương phân biệt: $\\Delta\' = (m+1)^2 - (3m+7) = m^2 - m - 6 > 0 \\Leftrightarrow m < -2$ hoặc $m > 3$; đồng thời $S = 2(m + 1) > 0 \\Leftrightarrow m > -1$ và $P = 3m + 7 > 0 \\Leftrightarrow m > -\\frac{7}{3}$. Kết hợp lại được $m > 3$. Do $m \\in \\mathbb{Z} \\cap [-10; 10]$ nên $m \\in \\{4, 5, 6, 7, 8, 9, 10\\}$, có $7$ giá trị. Chọn B.',
  },
  {
    id: 'g11-toan-so-27',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 8,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Xác suất tổ hợp, biến cố đối và kiểm tra tính độc lập',
    trapTag: 'Ngộ nhận hai biến cố cùng xuất hiện là độc lập mà không kiểm tra P(A giao B) = P(A)P(B)',
    title: 'Bài toán lấy ngẫu nhiên đồng thời 3 viên bi và kiểm tra tính độc lập',
    question:
      'Một hộp đựng $6$ viên bi đỏ và $4$ viên bi xanh (các viên bi đôi một phân biệt). Lấy ngẫu nhiên đồng thời $3$ viên bi từ hộp. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Xác suất để lấy được $3$ viên bi cùng màu bằng $\\frac{1}{5}$.',
        isCorrect: true,
        explain:
          'Số phần tử không gian mẫu là $C_{10}^3 = 120$. Số cách lấy 3 bi cùng màu là $C_6^3 + C_4^3 = 20 + 4 = 24$, suy ra $P(A) = \\frac{24}{120} = \\frac{1}{5}$.',
      },
      {
        subId: 'b',
        statement: 'Xác suất để lấy được ít nhất $1$ viên bi xanh bằng $\\frac{5}{6}$.',
        isCorrect: true,
        explain:
          'Dùng biến cố đối (lấy cả 3 bi đỏ): $P(B) = 1 - \\frac{C_6^3}{C_{10}^3} = 1 - \\frac{20}{120} = \\frac{5}{6}$.',
      },
      {
        subId: 'c',
        statement: 'Xác suất để lấy được đúng $2$ viên bi đỏ và $1$ viên bi xanh bằng $\\frac{1}{3}$.',
        isCorrect: false,
        explain:
          'Số cách lấy 2 đỏ, 1 xanh là $C_6^2 \\cdot C_4^1 = 15 \\cdot 4 = 60$, nên xác suất là $\\frac{60}{120} = \\frac{1}{2} \\neq \\frac{1}{3}$.',
      },
      {
        subId: 'd',
        statement:
          'Hai biến cố $A$: "lấy được $3$ viên bi cùng màu" và $B$: "lấy được ít nhất $1$ viên bi xanh" là hai biến cố độc lập.',
        isCorrect: false,
        explain:
          'Biến cố $A \\cap B$ là "lấy được 3 viên bi xanh", có $P(A \\cap B) = \\frac{C_4^3}{120} = \\frac{1}{30}$. Trong khi $P(A)\\cdot P(B) = \\frac{1}{5} \\cdot \\frac{5}{6} = \\frac{1}{6} \\neq \\frac{1}{30}$, nên $A$ và $B$ không độc lập.',
      },
    ],
    explanation:
      'Với $|\\Omega| = 120$: $P(A) = 1/5$, $P(B) = 5/6$, xác suất 2 đỏ 1 xanh là $1/2$, và $P(A \\cap B) = 1/30 \\neq P(A)P(B)$. Đáp án: a) Đúng, b) Đúng, c) Sai, d) Sai.',
  },
  {
    id: 'g11-toan-so-28',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 1,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Đếm số nghiệm phương trình lượng giác bậc hai theo sin x',
    trapTag: 'Thiếu họ nghiệm pi - alpha của sin x = 1/2 hoặc đếm sót trên đoạn [0; 4pi]',
    title: 'Đếm số nghiệm phương trình lượng giác trên đoạn [0; 4pi]',
    question:
      'Tìm số nghiệm của phương trình $\\cos 2x + 3\\sin x - 2 = 0$ thuộc đoạn $[0; 4\\pi]$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '6',
    explanation:
      'Dùng $\\cos 2x = 1 - 2\\sin^2 x$, phương trình trở thành $2\\sin^2 x - 3\\sin x + 1 = 0 \\Leftrightarrow \\sin x = 1$ hoặc $\\sin x = \\frac{1}{2}$. Trên mỗi chu kì độ dài $2\\pi$: $\\sin x = 1$ có $1$ nghiệm ($\\frac{\\pi}{2}$) và $\\sin x = \\frac{1}{2}$ có $2$ nghiệm ($\\frac{\\pi}{6}, \\frac{5\\pi}{6}$). Vì $[0; 4\\pi]$ gồm đúng $2$ chu kì liên tiếp và $x = 0, 2\\pi, 4\\pi$ không là nghiệm, tổng số nghiệm là $2 \\cdot (1 + 2) = 6$.',
  },
  {
    id: 'g11-toan-so-29',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 3,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Khoảng tứ phân vị của mẫu số liệu ghép nhóm',
    trapTag: 'Nhầm vị trí 3n/4 hoặc nhầm tần số tích lũy khi tính Q3',
    title: 'Tính khoảng tứ phân vị của mẫu số liệu ghép nhóm gồm 80 học sinh',
    question:
      'Thời gian hoàn thành một bài kiểm tra (đơn vị: phút) của $80$ học sinh được thống kê ở bảng sau: $[10; 20)$ có $10$ em; $[20; 30)$ có $20$ em; $[30; 40)$ có $24$ em; $[40; 50)$ có $15$ em; $[50; 60)$ có $11$ em. Tính khoảng tứ phân vị $\\Delta_Q = Q_3 - Q_1$ của mẫu số liệu ghép nhóm trên.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '19',
    explanation:
      'Ta có $n = 80$, tần số tích lũy lần lượt là $10; 30; 54; 69; 80$. Với $\\frac{n}{4} = 20 \\in (10; 30]$, nhóm chứa $Q_1$ là $[20; 30)$ nên $Q_1 = 20 + \\frac{20 - 10}{20} \\cdot 10 = 25$. Với $\\frac{3n}{4} = 60 \\in (54; 69]$, nhóm chứa $Q_3$ là $[40; 50)$ nên $Q_3 = 40 + \\frac{60 - 54}{15} \\cdot 10 = 44$. Vậy $\\Delta_Q = Q_3 - Q_1 = 44 - 25 = 19$.',
  },
  {
    id: 'g11-toan-so-30',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 5,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Tìm tham số từ giới hạn dạng 0/0 chứa căn thức',
    trapTag: 'Quên điều kiện tử thức bằng 0 tại x = 2 khi mẫu tiến về 0',
    title: 'Xác định tham số a, b từ giới hạn hàm số chứa căn',
    question:
      'Biết rằng $\\lim_{x \\to 2} \\frac{\\sqrt{ax + b} - 3}{x - 2} = \\frac{2}{3}$ với $a, b \\in \\mathbb{R}$. Tính giá trị biểu thức $T = a + 2b$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '6',
    explanation:
      'Vì giới hạn hữu hạn khi $x \\to 2$ và mẫu tiến về $0$ nên tử phải tiến về $0$: $\\sqrt{2a + b} - 3 = 0 \\Rightarrow 2a + b = 9 \\Rightarrow b = 9 - 2a$. Thay vào giới hạn và nhân liên hợp: $\\lim_{x \\to 2} \\frac{a(x - 2)}{(x - 2)(\\sqrt{ax + b} + 3)} = \\frac{a}{6}$. Theo giả thiết $\\frac{a}{6} = \\frac{2}{3} \\Rightarrow a = 4$, suy ra $b = 9 - 8 = 1$. Do đó $T = a + 2b = 4 + 2 \\cdot 1 = 6$.',
  },
  {
    id: 'g11-toan-so-31',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 6,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Bài toán lãi kép và ứng dụng lôgarit',
    trapTag: 'Làm tròn xuống 10 thay vì làm tròn lên 11 để số tiền thực sự vượt quá 200 triệu',
    title: 'Tính số năm gửi tiết kiệm lãi kép tối thiểu để vốn tăng gấp đôi',
    question:
      'Một người gửi tiết kiệm $100$ triệu đồng vào ngân hàng theo thể thức lãi kép kì hạn $1$ năm với lãi suất $7\\%/\\text{năm}$ (lãi hằng năm nhập vào gốc và không rút ra). Hỏi sau ít nhất bao nhiêu năm thì số tiền cả vốn lẫn lãi người đó nhận được vượt quá $200$ triệu đồng?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '11',
    explanation:
      'Sau $n$ năm ($n \\in \\mathbb{N}^*$), số tiền nhận được là $T_n = 100 \\cdot (1 + 0{,}07)^n$. Yêu cầu bài toán tương đương $100 \\cdot (1{,}07)^n > 200 \\Leftrightarrow (1{,}07)^n > 2 \\Leftrightarrow n > \\log_{1{,}07} 2 \\approx 10{,}24$. Vì $n$ nguyên dương nên số năm ít nhất là $11$.',
  },
  {
    id: 'g11-toan-so-32',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 9,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Ý nghĩa cơ học của đạo hàm: vận tốc và gia tốc',
    trapTag: 'Lấy nhầm giá trị s(4) thay vì vận tốc v(4) = s\'(4)',
    title: 'Tìm vận tốc lớn nhất của chất điểm chuyển động thẳng',
    question:
      'Một chất điểm chuyển động thẳng có phương trình quãng đường $s(t) = -\\frac{1}{3}t^3 + 4t^2 + 9t$ (với $t \\ge 0$ tính bằng giây, $s$ tính bằng mét). Tìm vận tốc lớn nhất của chất điểm trong khoảng thời gian từ $t = 0$ đến $t = 8$ giây (đơn vị: m/s).',
    defaultPoints: 0.5,
    shortAnswerCorrect: '25',
    explanation:
      "Vận tốc tức thời của chất điểm tại thời điểm $t$ là $v(t) = s'(t) = -t^2 + 8t + 9 = -(t - 4)^2 + 25$. Trên đoạn $[0; 8]$, vận tốc đạt giá trị lớn nhất tại $t = 4$ (khi gia tốc $a(t) = v'(t) = 0$) và $v_{\\max} = v(4) = 25\\text{ m/s}$.",
  },

  // =========================================================================
  // PHẦN 2: TOÁN HÌNH HỌC KHÔNG GIAN LỚP 11 (32 CÂU: g11-toan-hinh-01 .. 32)
  // Chương HK1: 4 (4A), 10 (4B) | Chương HK2: 7 (7A), 11 (7B)
  // =========================================================================

  // --- NHẬN BIẾT (8 SINGLE_CHOICE) ---
  {
    id: 'g11-toan-hinh-01',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Các cách xác định một mặt phẳng',
    trapTag: 'Quên điều kiện không thẳng hàng hoặc điểm không thuộc đường thẳng',
    title: 'Điều kiện xác định duy nhất một mặt phẳng',
    question:
      'Trong không gian, yếu tố nào sau đây xác định duy nhất một mặt phẳng?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Ba điểm phân biệt bất kì.' },
      { key: 'B', content: 'Một đường thẳng và một điểm bất kì.' },
      { key: 'C', content: 'Ba điểm không thẳng hàng.' },
      { key: 'D', content: 'Hai đường thẳng chéo nhau.' },
    ],
    correctChoice: 'C',
    explanation:
      'Theo tiên đề hình học không gian, qua ba điểm không thẳng hàng xác định duy nhất một mặt phẳng. Ba phương án còn lại đều sai vì thiếu điều kiện hoặc hai đường chéo nhau không đồng phẳng. Chọn C.',
  },
  {
    id: 'g11-toan-hinh-02',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Vị trí tương đối của hai đường thẳng trong không gian',
    trapTag: 'Nhìn hình chiếu phẳng 2D tưởng hai đường thẳng cắt nhau',
    title: 'Nhận diện hai đường thẳng chéo nhau trong hình chóp',
    question:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình bình hành. Hai đường thẳng $SA$ và $BC$ có vị trí tương đối là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Song song.' },
      { key: 'B', content: 'Cắt nhau.' },
      { key: 'C', content: 'Trùng nhau.' },
      { key: 'D', content: 'Chéo nhau.' },
    ],
    correctChoice: 'D',
    explanation:
      'Vì $BC \\subset (ABCD)$, $A \\in (ABCD)$ nhưng $A \\notin BC$ và $S \\notin (ABCD)$, nên không có mặt phẳng nào cùng chứa $SA$ và $BC$. Vậy $SA$ và $BC$ chéo nhau. Chọn D.',
  },
  {
    id: 'g11-toan-hinh-03',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 10,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Điều kiện đường thẳng song song với mặt phẳng',
    trapTag: 'Ngộ nhận đường song song mặt thì song song với mọi đường trong mặt',
    title: 'Dấu hiệu nhận biết đường thẳng song song với mặt phẳng',
    question:
      'Cho đường thẳng $d$ không nằm trong mặt phẳng $(P)$. Nếu đường thẳng $d$ song song với một đường thẳng $a$ nằm trong $(P)$ thì khẳng định nào sau đây đúng?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$d \\parallel (P)$.' },
      { key: 'B', content: '$d$ cắt $(P)$.' },
      { key: 'C', content: '$d \\perp (P)$.' },
      { key: 'D', content: '$d$ song song với mọi đường thẳng nằm trong $(P)$.' },
    ],
    correctChoice: 'A',
    explanation:
      'Theo định lí dấu hiệu nhận biết: nếu đường thẳng $d$ không nằm trong $(P)$ và song song với một đường thẳng $a$ nằm trong $(P)$ thì $d \\parallel (P)$. Chọn A.',
  },
  {
    id: 'g11-toan-hinh-04',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 10,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Tính chất hình lăng trụ',
    trapTag: 'Nhầm mặt bên hình lăng trụ với hình tam giác của hình chóp',
    title: 'Tính chất mặt bên của hình lăng trụ tam giác',
    question:
      'Khẳng định nào sau đây là ĐÚNG về một hình lăng trụ tam giác $ABC.A\'B\'C\'$?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Các mặt bên của hình lăng trụ là các hình tam giác.' },
      { key: 'B', content: 'Các mặt bên của hình lăng trụ là các hình bình hành.' },
      { key: 'C', content: 'Hai đáy là hai tam giác có diện tích khác nhau.' },
      { key: 'D', content: 'Các cạnh bên cắt nhau tại một điểm.' },
    ],
    correctChoice: 'B',
    explanation:
      'Trong hình lăng trụ, các cạnh bên song song và bằng nhau, hai đáy là hai đa giác bằng nhau nằm trên hai mặt phẳng song song, và các mặt bên là các hình bình hành. Chọn B.',
  },
  {
    id: 'g11-toan-hinh-05',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 7,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Định nghĩa đường thẳng vuông góc với mặt phẳng',
    trapTag: 'Nhầm cạnh bên SB, SC, SD với các đường nằm trong mặt đáy',
    title: 'Tính chất đường thẳng vuông góc với mặt phẳng đáy',
    question:
      'Cho hình chóp $S.ABCD$ có $SA \\perp (ABCD)$. Đường thẳng $SA$ vuông góc với đường thẳng nào sau đây?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$SB$' },
      { key: 'B', content: '$SC$' },
      { key: 'C', content: '$BD$' },
      { key: 'D', content: '$SD$' },
    ],
    correctChoice: 'C',
    explanation:
      'Vì $SA \\perp (ABCD)$ nên $SA$ vuông góc với mọi đường thẳng nằm trong mặt phẳng $(ABCD)$. Do $BD \\subset (ABCD)$ nên $SA \\perp BD$. Chọn C.',
  },
  {
    id: 'g11-toan-hinh-06',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 7,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Góc giữa hai đường thẳng trong không gian',
    trapTag: 'Lúng túng khi hai đường thẳng không cắt nhau trong hình lập phương',
    title: 'Tính góc giữa hai đường thẳng chéo nhau trong hình lập phương',
    question:
      'Cho hình lập phương $ABCD.A\'B\'C\'D\'$. Góc giữa hai đường thẳng $AB$ và $B\'C\'$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$30^\\circ$' },
      { key: 'B', content: '$45^\\circ$' },
      { key: 'C', content: '$60^\\circ$' },
      { key: 'D', content: '$90^\\circ$' },
    ],
    correctChoice: 'D',
    explanation:
      'Trong hình lập phương, ta có $B\'C\' \\parallel BC$, suy ra $(AB, B\'C\') = (AB, BC) = \\widehat{ABC} = 90^\\circ$. Chọn D.',
  },
  {
    id: 'g11-toan-hinh-07',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 11,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Công thức thể tích khối chóp',
    trapTag: 'Quên hệ số 1/3 trong công thức thể tích khối chóp',
    title: 'Tính thể tích khối chóp khi biết diện tích đáy và chiều cao',
    question:
      'Thể tích $V$ của khối chóp có diện tích đáy $B = 12$ và chiều cao $h = 5$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$60$' },
      { key: 'B', content: '$20$' },
      { key: 'C', content: '$30$' },
      { key: 'D', content: '$15$' },
    ],
    correctChoice: 'B',
    explanation:
      'Áp dụng công thức thể tích khối chóp $V = \\frac{1}{3}Bh = \\frac{1}{3} \\cdot 12 \\cdot 5 = 20$. Chọn B.',
  },
  {
    id: 'g11-toan-hinh-08',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 11,
    bloomLevel: BloomLevel.NHAN_BIET,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Khoảng cách từ một điểm đến một mặt phẳng',
    trapTag: 'Chia nhầm chiều cao cho 2 hoặc 3 như công thức thể tích',
    title: 'Xác định khoảng cách từ đỉnh S đến mặt đáy (ABC)',
    question:
      'Cho hình chóp $S.ABC$ có cạnh bên $SA \\perp (ABC)$ và $SA = 6$. Khoảng cách từ điểm $S$ đến mặt phẳng $(ABC)$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$2$' },
      { key: 'B', content: '$3$' },
      { key: 'C', content: '$6$' },
      { key: 'D', content: '$6\\sqrt{2}$' },
    ],
    correctChoice: 'C',
    explanation:
      'Do $SA \\perp (ABC)$ tại $A$ nên hình chiếu vuông góc của $S$ lên $(ABC)$ là $A$, suy ra $d\\bigl(S, (ABC)\\bigr) = SA = 6$. Chọn C.',
  },

  // --- THÔNG HIỂU (5 SINGLE_CHOICE, 3 TRUE_FALSE) ---
  {
    id: 'g11-toan-hinh-09',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Giao tuyến của hai mặt phẳng chứa hai đường thẳng song song',
    trapTag: 'Nhầm giao tuyến với đường thẳng nối S và giao điểm hai cạnh bên của hình thang',
    title: 'Tìm giao tuyến của hai mặt bên chứa hai đáy hình thang',
    question:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình thang với đáy lớn $AB$ ($AB \\parallel CD$). Giao tuyến của hai mặt phẳng $(SAB)$ và $(SCD)$ là:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: 'Đường thẳng $SO$ với $O = AC \\cap BD$.' },
      { key: 'B', content: 'Đường thẳng đi qua $S$ và song song với $AB$.' },
      { key: 'C', content: 'Đường thẳng đi qua $S$ và song song với $AD$.' },
      { key: 'D', content: 'Đường thẳng $SI$ với $I = AD \\cap BC$.' },
    ],
    correctChoice: 'B',
    explanation:
      'Hai mặt phẳng $(SAB)$ và $(SCD)$ có điểm chung $S$ và lần lượt chứa hai đường thẳng song song $AB, CD$, nên giao tuyến của chúng là đường thẳng đi qua $S$ và song song với $AB$ (và $CD$). Chọn B.',
  },
  {
    id: 'g11-toan-hinh-10',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 10,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Đường thẳng song song với mặt phẳng qua đường trung bình',
    trapTag: 'Chọn nhầm mặt phẳng (ABC) là mặt phẳng chứa MN',
    title: 'Xác định mặt phẳng song song với đường trung bình trong tứ diện',
    question:
      'Cho tứ diện $ABCD$. Gọi $M, N$ lần lượt là trung điểm của các cạnh $AB$ và $AC$. Đường thẳng $MN$ song song với mặt phẳng nào sau đây?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$(ABC)$' },
      { key: 'B', content: '$(ABD)$' },
      { key: 'C', content: '$(ACD)$' },
      { key: 'D', content: '$(BCD)$' },
    ],
    correctChoice: 'D',
    explanation:
      'Trong tam giác $ABC$, $MN$ là đường trung bình nên $MN \\parallel BC$. Vì $BC \\subset (BCD)$ và $MN \\not\\subset (BCD)$ nên $MN \\parallel (BCD)$. Chọn D.',
  },
  {
    id: 'g11-toan-hinh-11',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 7,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Chứng minh đường thẳng vuông góc mặt phẳng',
    trapTag: 'Suy luận sai tính đối xứng rằng BD vuông góc (SAC) thì AC cũng vuông góc (SBD)',
    title: 'Nhận biết quan hệ vuông góc sai trong hình chóp đáy hình vuông',
    question:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình vuông và $SA \\perp (ABCD)$. Khẳng định nào sau đây SAI?',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$BC \\perp (SAB)$' },
      { key: 'B', content: '$CD \\perp (SAD)$' },
      { key: 'C', content: '$BD \\perp (SAC)$' },
      { key: 'D', content: '$AC \\perp (SBD)$' },
    ],
    correctChoice: 'D',
    explanation:
      'Ta có $BC \\perp AB, BC \\perp SA \\Rightarrow BC \\perp (SAB)$; tương tự $CD \\perp (SAD)$ và $BD \\perp (SAC)$. Tuy nhiên $AC$ không vuông góc với $(SBD)$ vì nếu $AC \\perp (SBD)$ thì $AC \\perp SB$, kết hợp $AC \\perp SA$ sẽ suy ra $AC \\perp AB$ (vô lí vì $\\widehat{BAC} = 45^\\circ$). Chọn D.',
  },
  {
    id: 'g11-toan-hinh-12',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 7,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Góc giữa đường thẳng và mặt phẳng',
    trapTag: 'Nhầm hình chiếu AC với cạnh đáy a khi tính tang góc',
    title: 'Tính góc giữa cạnh bên SC và mặt đáy hình vuông',
    question:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình vuông cạnh $a$, cạnh bên $SA \\perp (ABCD)$ và $SA = a\\sqrt{6}$. Góc giữa đường thẳng $SC$ và mặt phẳng $(ABCD)$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$30^\\circ$' },
      { key: 'B', content: '$45^\\circ$' },
      { key: 'C', content: '$60^\\circ$' },
      { key: 'D', content: '$90^\\circ$' },
    ],
    correctChoice: 'C',
    explanation:
      'Vì $SA \\perp (ABCD)$ nên hình chiếu vuông góc của $SC$ lên $(ABCD)$ là $AC$. Góc cần tìm là $\\widehat{SCA}$. Ta có $AC = a\\sqrt{2}$, suy ra $\\tan\\widehat{SCA} = \\frac{SA}{AC} = \\frac{a\\sqrt{6}}{a\\sqrt{2}} = \\sqrt{3} \\Rightarrow \\widehat{SCA} = 60^\\circ$. Chọn C.',
  },
  {
    id: 'g11-toan-hinh-13',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 11,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Thể tích khối lăng trụ đứng',
    trapTag: 'Nhân thêm hệ số 1/3 hoặc tính sai diện tích tam giác đều cạnh 2a',
    title: 'Tính thể tích khối lăng trụ tam giác đều',
    question:
      'Cho khối lăng trụ đứng $ABC.A\'B\'C\'$ có đáy $ABC$ là tam giác đều cạnh $2a$ và cạnh bên $AA\' = 3a$. Thể tích của khối lăng trụ đã cho bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\sqrt{3}a^3$' },
      { key: 'B', content: '$3\\sqrt{3}a^3$' },
      { key: 'C', content: '$6\\sqrt{3}a^3$' },
      { key: 'D', content: '$\\frac{3\\sqrt{3}}{2}a^3$' },
    ],
    correctChoice: 'B',
    explanation:
      'Diện tích tam giác đều $ABC$ cạnh $2a$ là $S_{ABC} = \\frac{(2a)^2\\sqrt{3}}{4} = a^2\\sqrt{3}$. Vì lăng trụ đứng nên $h = AA\' = 3a$, suy ra $V = S_{ABC} \\cdot AA\' = 3\\sqrt{3}a^3$. Chọn B.',
  },
  {
    id: 'g11-toan-hinh-14',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Giao tuyến và quan hệ song song trong hình chóp đáy hình bình hành',
    trapTag: 'Ngộ nhận hai đường không đồng phẳng MN và SC cắt nhau',
    title: 'Xét quan hệ song song, giao tuyến trong hình chóp S.ABCD',
    question:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình bình hành tâm $O$. Gọi $M, N$ lần lượt là trung điểm của các cạnh $SA$ và $SD$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Giao tuyến của hai mặt phẳng $(SAC)$ và $(SBD)$ là đường thẳng $SO$.',
        isCorrect: true,
        explain:
          'Điểm $S$ và tâm $O = AC \\cap BD$ đều thuộc cả hai mặt phẳng $(SAC)$ và $(SBD)$, nên giao tuyến là $SO$.',
      },
      {
        subId: 'b',
        statement: 'Hai đường thẳng $MN$ và $BC$ song song với nhau.',
        isCorrect: true,
        explain:
          '$MN$ là đường trung bình của $\\triangle SAD$ nên $MN \\parallel AD$. Mặt khác $AD \\parallel BC$ nên $MN \\parallel BC$.',
      },
      {
        subId: 'c',
        statement: 'Ba điểm $M, N, O$ thẳng hàng.',
        isCorrect: false,
        explain:
          'Đường thẳng $MN$ nằm trong mặt phẳng $(SAD)$, trong khi $O \\notin (SAD)$ nên ba điểm $M, N, O$ không thẳng hàng.',
      },
      {
        subId: 'd',
        statement: 'Hai đường thẳng $MN$ và $SC$ cắt nhau.',
        isCorrect: false,
        explain:
          'Đường thẳng $SC$ cắt mặt phẳng $(SAD)$ tại $S \\notin MN$, nên $MN$ và $SC$ chéo nhau.',
      },
    ],
    explanation:
      'Ta có $(SAC) \\cap (SBD) = SO$ và $MN \\parallel AD \\parallel BC$. Các mệnh đề c), d) sai vì $O \\notin (SAD)$ và $MN, SC$ chéo nhau. Đáp án: a) Đúng, b) Đúng, c) Sai, d) Sai.',
  },
  {
    id: 'g11-toan-hinh-15',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 10,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Hai mặt phẳng song song trong hình hộp',
    trapTag: 'Nhầm hai đường chéo của hình hộp song song thay vì cắt nhau tại tâm',
    title: 'Quan hệ song song giữa đường thẳng và mặt phẳng trong hình hộp',
    question:
      'Cho hình hộp $ABCD.A\'B\'C\'D\'$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Mặt phẳng $(ABCD)$ song song với mặt phẳng $(A\'B\'C\'D\')$.',
        isCorrect: true,
        explain: 'Theo định nghĩa hình hộp, hai mặt đáy $(ABCD)$ và $(A\'B\'C\'D\')$ song song với nhau.',
      },
      {
        subId: 'b',
        statement: 'Đường thẳng $BD$ song song với mặt phẳng $(A\'B\'C\'D\')$.',
        isCorrect: true,
        explain:
          'Do $BB\'D\'D$ là hình bình hành nên $BD \\parallel B\'D\' \\subset (A\'B\'C\'D\')$, mà $BD \\not\\subset (A\'B\'C\'D\')$ nên $BD \\parallel (A\'B\'C\'D\')$.',
      },
      {
        subId: 'c',
        statement: 'Mặt phẳng $(BDA\')$ song song với mặt phẳng $(B\'D\'C)$.',
        isCorrect: true,
        explain:
          'Trong $(BDA\')$ có hai đường thẳng cắt nhau $BD, A\'D$ lần lượt song song với $B\'D\', B\'C$ nằm trong $(B\'D\'C)$, nên $(BDA\') \\parallel (B\'D\'C)$.',
      },
      {
        subId: 'd',
        statement: 'Hai đường thẳng $A\'C$ và $B\'D$ song song với nhau.',
        isCorrect: false,
        explain:
          '$A\'C$ và $B\'D$ là hai đường chéo của hình hộp nên chúng cắt nhau tại trung điểm của mỗi đường (tâm hình hộp).',
      },
    ],
    explanation:
      'Trong hình hộp: $(ABCD) \\parallel (A\'B\'C\'D\')$, $BD \\parallel (A\'B\'C\'D\')$, $(BDA\') \\parallel (B\'D\'C)$ và các đường chéo cắt nhau tại tâm. Đáp án: a) Đúng, b) Đúng, c) Đúng, d) Sai.',
  },
  {
    id: 'g11-toan-hinh-16',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 11,
    bloomLevel: BloomLevel.THONG_HIEU,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Thể tích và khoảng cách trong hình chóp đáy chữ nhật',
    trapTag: 'Quên hệ số 1/3 khi tính thể tích khối chóp S.ABCD',
    title: 'Tính thể tích và khoảng cách của hình chóp S.ABCD có SA vuông góc đáy',
    question:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình chữ nhật với $AB = 3a$, $AD = 4a$, cạnh bên $SA \\perp (ABCD)$ và $SA = 6a$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Diện tích đáy $ABCD$ bằng $12a^2$.',
        isCorrect: true,
        explain: 'Diện tích hình chữ nhật $ABCD$ là $S_{ABCD} = AB \\cdot AD = 3a \\cdot 4a = 12a^2$.',
      },
      {
        subId: 'b',
        statement: 'Thể tích của khối chóp $S.ABCD$ bằng $72a^3$.',
        isCorrect: false,
        explain:
          '$V_{S.ABCD} = \\frac{1}{3} S_{ABCD} \\cdot SA = \\frac{1}{3} \\cdot 12a^2 \\cdot 6a = 24a^3 \\neq 72a^3$.',
      },
      {
        subId: 'c',
        statement: 'Khoảng cách từ điểm $C$ đến mặt phẳng $(SAB)$ bằng $4a$.',
        isCorrect: true,
        explain:
          'Vì $CB \\perp AB$ và $CB \\perp SA$ nên $CB \\perp (SAB)$, suy ra $d\\bigl(C, (SAB)\\bigr) = CB = AD = 4a$.',
      },
      {
        subId: 'd',
        statement: 'Thể tích của khối chóp $S.ABC$ bằng $12a^3$.',
        isCorrect: true,
        explain:
          'Vì $S_{ABC} = \\frac{1}{2} S_{ABCD}$ và cùng chiều cao $SA$ nên $V_{S.ABC} = \\frac{1}{2} V_{S.ABCD} = 12a^3$.',
      },
    ],
    explanation:
      'Ta có $S_{ABCD} = 12a^2$, $V_{S.ABCD} = 24a^3$, $d(C, (SAB)) = 4a$ và $V_{S.ABC} = 12a^3$. Đáp án: a) Đúng, b) Sai, c) Đúng, d) Đúng.',
  },

  // --- VẬN DỤNG (3 SINGLE_CHOICE, 3 TRUE_FALSE, 2 SHORT_ANSWER) ---
  {
    id: 'g11-toan-hinh-17',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Giao điểm đường thẳng với mặt phẳng và định lí Menelaus',
    trapTag: 'Đảo ngược tỉ số EC/EB thành EB/EC',
    title: 'Tính tỉ số đoạn thẳng tại giao điểm của đường thẳng MN với mặt phẳng (BCD)',
    question:
      'Cho tứ diện $ABCD$. Gọi $M$ là trung điểm của cạnh $AB$ và $N$ là điểm thuộc cạnh $AC$ sao cho $AN = 2NC$. Đường thẳng $MN$ cắt mặt phẳng $(BCD)$ tại điểm $E$. Tỉ số $\\frac{EC}{EB}$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\frac{1}{2}$' },
      { key: 'B', content: '$2$' },
      { key: 'C', content: '$\\frac{1}{3}$' },
      { key: 'D', content: '$\\frac{2}{3}$' },
    ],
    correctChoice: 'A',
    explanation:
      'Trong mặt phẳng $(ABC)$, $E = MN \\cap BC$. Áp dụng định lí Menelaus cho $\\triangle ABC$ với cát tuyến $M, N, E$: $\\frac{MA}{MB} \\cdot \\frac{EB}{EC} \\cdot \\frac{NC}{NA} = 1$. Do $\\frac{MA}{MB} = 1$ và $\\frac{NC}{NA} = \\frac{1}{2}$, suy ra $\\frac{EB}{EC} = 2 \\Rightarrow \\frac{EC}{EB} = \\frac{1}{2}$. Chọn A.',
  },
  {
    id: 'g11-toan-hinh-18',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 7,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Góc phẳng nhị diện',
    trapTag: 'Xác định sai góc phẳng nhị diện thành góc SCA',
    title: 'Tính số đo góc phẳng nhị diện [S, CD, A]',
    question:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình vuông cạnh $a$, cạnh bên $SA \\perp (ABCD)$ và $SA = a\\sqrt{3}$. Số đo của góc phẳng nhị diện $[S, CD, A]$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$30^\\circ$' },
      { key: 'B', content: '$45^\\circ$' },
      { key: 'C', content: '$60^\\circ$' },
      { key: 'D', content: '$90^\\circ$' },
    ],
    correctChoice: 'C',
    explanation:
      'Vì $CD \\perp AD$ và $CD \\perp SA$ nên $CD \\perp (SAD) \\Rightarrow CD \\perp SD$. Do đó góc phẳng nhị diện $[S, CD, A]$ là $\\widehat{SDA}$. Trong $\\triangle SAD$ vuông tại $A$, ta có $\\tan\\widehat{SDA} = \\frac{SA}{AD} = \\frac{a\\sqrt{3}}{a} = \\sqrt{3} \\Rightarrow \\widehat{SDA} = 60^\\circ$. Chọn C.',
  },
  {
    id: 'g11-toan-hinh-19',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 11,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Khoảng cách từ chân đường cao đến mặt bên',
    trapTag: 'Nhầm chân đường vuông góc từ A lên (SBC) rơi vào cạnh BC thay vì SB',
    title: 'Tính khoảng cách từ A đến mặt bên (SBC)',
    question:
      'Cho hình chóp $S.ABC$ có đáy $ABC$ là tam giác vuông tại $B$ với $AB = 3a$, $BC = 4a$, cạnh bên $SA \\perp (ABC)$ và $SA = 4a$. Khoảng cách từ điểm $A$ đến mặt phẳng $(SBC)$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\frac{12a}{5}$' },
      { key: 'B', content: '$\\frac{5a}{12}$' },
      { key: 'C', content: '$\\frac{12a}{7}$' },
      { key: 'D', content: '$2a$' },
    ],
    correctChoice: 'A',
    explanation:
      'Ta có $BC \\perp AB$ và $BC \\perp SA$ nên $BC \\perp (SAB)$. Kẻ $AH \\perp SB$ tại $H$ thì $AH \\perp BC$ và $AH \\perp SB \\Rightarrow AH \\perp (SBC)$. Trong $\\triangle SAB$ vuông tại $A$: $AH = \\frac{SA \\cdot AB}{\\sqrt{SA^2 + AB^2}} = \\frac{4a \\cdot 3a}{5a} = \\frac{12a}{5}$. Chọn A.',
  },
  {
    id: 'g11-toan-hinh-20',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 10,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Thiết diện tạo bởi mặt phẳng song song với mặt đáy',
    trapTag: 'Nhầm tỉ số diện tích bằng tỉ số đồng dạng k thay vì k bình phương',
    title: 'Phân tích thiết diện song song với mặt đáy của hình chóp',
    question:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình bình hành tâm $O$ với $AB = 6$, $AD = 4$. Gọi $M$ là trung điểm của cạnh $SA$. Mặt phẳng $(\\alpha)$ đi qua $M$ và song song với mặt phẳng $(ABCD)$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Thiết diện của hình chóp cắt bởi mặt phẳng $(\\alpha)$ là một hình bình hành.',
        isCorrect: true,
        explain:
          'Do $(\\alpha) \\parallel (ABCD)$ nên các giao tuyến với mặt bên song song tương ứng với $AB, BC, CD, DA$, tạo thành tứ giác $MNPQ$ có các cạnh đối song song (hình bình hành).',
      },
      {
        subId: 'b',
        statement: 'Chu vi của thiết diện bằng $10$.',
        isCorrect: true,
        explain:
          '$M, N, P, Q$ lần lượt là trung điểm của $SA, SB, SC, SD$ nên $MN = \\frac{AB}{2} = 3$, $MQ = \\frac{AD}{2} = 2$. Chu vi thiết diện bằng $2(3 + 2) = 10$.',
      },
      {
        subId: 'c',
        statement: 'Tỉ số giữa diện tích thiết diện và diện tích đáy $ABCD$ bằng $\\frac{1}{2}$.',
        isCorrect: false,
        explain:
          'Thiết diện đồng dạng với đáy theo tỉ số $k = \\frac{1}{2}$, nên tỉ số diện tích là $k^2 = \\frac{1}{4} \\neq \\frac{1}{2}$.',
      },
      {
        subId: 'd',
        statement: 'Đường thẳng $SO$ cắt mặt phẳng $(\\alpha)$ tại trung điểm của đoạn thẳng $SO$.',
        isCorrect: true,
        explain:
          'Trong $(SAC)$, giao tuyến $MP$ là đường trung bình song song $AC$ nên cắt $SO$ tại trung điểm của $SO$.',
      },
    ],
    explanation:
      'Thiết diện $MNPQ$ là hình bình hành có chu vi $10$, diện tích bằng $\\frac{1}{4} S_{ABCD}$, và $SO$ cắt $(\\alpha)$ tại trung điểm $SO$. Đáp án: a) Đúng, b) Đúng, c) Sai, d) Đúng.',
  },
  {
    id: 'g11-toan-hinh-21',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 7,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Hai mặt phẳng vuông góc, góc đường-mặt và góc nhị diện',
    trapTag: 'Nhầm giá trị tan(SBA) = căn 3 / 2 với tan 60 độ = căn 3',
    title: 'Quan hệ vuông góc và góc trong hình chóp S.ABC đáy tam giác đều',
    question:
      'Cho hình chóp $S.ABC$ có đáy $ABC$ là tam giác đều cạnh $2a$, cạnh bên $SA \\perp (ABC)$ và $SA = a\\sqrt{3}$. Gọi $M$ là trung điểm của cạnh $BC$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Đường thẳng $BC$ vuông góc với mặt phẳng $(SAM)$.',
        isCorrect: true,
        explain:
          'Vì $\\triangle ABC$ đều nên $BC \\perp AM$, đồng thời $SA \\perp (ABC) \\Rightarrow BC \\perp SA$. Do đó $BC \\perp (SAM)$.',
      },
      {
        subId: 'b',
        statement: 'Hai mặt phẳng $(SBC)$ và $(SAM)$ vuông góc với nhau.',
        isCorrect: true,
        explain: 'Vì $BC \\perp (SAM)$ và $BC \\subset (SBC)$ nên $(SBC) \\perp (SAM)$.',
      },
      {
        subId: 'c',
        statement: 'Góc giữa đường thẳng $SB$ và mặt phẳng $(ABC)$ bằng $60^\\circ$.',
        isCorrect: false,
        explain:
          'Góc giữa $SB$ và $(ABC)$ là $\\widehat{SBA}$ có $\\tan\\widehat{SBA} = \\frac{SA}{AB} = \\frac{a\\sqrt{3}}{2a} = \\frac{\\sqrt{3}}{2} \\neq \\sqrt{3}$, nên góc này khác $60^\\circ$.',
      },
      {
        subId: 'd',
        statement: 'Số đo góc phẳng nhị diện $[S, BC, A]$ bằng $45^\\circ$.',
        isCorrect: true,
        explain:
          'Do $BC \\perp (SAM)$ nên góc phẳng nhị diện $[S, BC, A]$ là $\\widehat{SMA}$. Ta có $AM = \\frac{2a\\sqrt{3}}{2} = a\\sqrt{3} = SA$, suy ra $\\tan\\widehat{SMA} = 1 \\Rightarrow \\widehat{SMA} = 45^\\circ$.',
      },
    ],
    explanation:
      'Ta có $BC \\perp (SAM)$, $(SBC) \\perp (SAM)$, góc nhị diện $[S, BC, A] = 45^\\circ$, còn $\\tan(SB, (ABC)) = \\frac{\\sqrt{3}}{2}$. Đáp án: a) Đúng, b) Đúng, c) Sai, d) Đúng.',
  },
  {
    id: 'g11-toan-hinh-22',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 11,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Chiều cao, thể tích và khoảng cách trong hình chóp tứ giác đều',
    trapTag: 'Quên nhân đôi khoảng cách khi đổi điểm từ tâm O sang đỉnh A',
    title: 'Tính chiều cao, thể tích và khoảng cách của hình chóp tứ giác đều',
    question:
      'Cho hình chóp tứ giác đều $S.ABCD$ có cạnh đáy $AB = 6$ và cạnh bên $SA = 3\\sqrt{6}$. Gọi $O$ là tâm của đáy $ABCD$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Chiều cao $SO$ của hình chóp bằng $6$.',
        isCorrect: true,
        explain:
          'Đường chéo $AC = 6\\sqrt{2} \\Rightarrow OA = 3\\sqrt{2}$. Khi đó $SO = \\sqrt{SA^2 - OA^2} = \\sqrt{54 - 18} = 6$.',
      },
      {
        subId: 'b',
        statement: 'Thể tích của khối chóp $S.ABCD$ bằng $72$.',
        isCorrect: true,
        explain: '$V = \\frac{1}{3} S_{ABCD} \\cdot SO = \\frac{1}{3} \\cdot 6^2 \\cdot 6 = 72$.',
      },
      {
        subId: 'c',
        statement: 'Khoảng cách từ $O$ đến mặt phẳng $(SCD)$ bằng $\\frac{6\\sqrt{5}}{5}$.',
        isCorrect: true,
        explain:
          'Gọi $M$ là trung điểm $CD$ thì $OM = 3$ và $CD \\perp (SOM)$. Kẻ $OH \\perp SM$, ta có $d\\bigl(O, (SCD)\\bigr) = OH = \\frac{SO \\cdot OM}{\\sqrt{SO^2 + OM^2}} = \\frac{6 \\cdot 3}{\\sqrt{45}} = \\frac{6\\sqrt{5}}{5}$.',
      },
      {
        subId: 'd',
        statement: 'Khoảng cách từ $A$ đến mặt phẳng $(SCD)$ bằng $\\frac{6\\sqrt{5}}{5}$.',
        isCorrect: false,
        explain:
          'Vì $AC \\cap (SCD) = C$ và $AC = 2OC$ nên $d\\bigl(A, (SCD)\\bigr) = 2d\\bigl(O, (SCD)\\bigr) = \\frac{12\\sqrt{5}}{5}$.',
      },
    ],
    explanation:
      'Ta có $SO = 6$, $V = 72$, $d(O, (SCD)) = \\frac{6\\sqrt{5}}{5}$ và $d(A, (SCD)) = \\frac{12\\sqrt{5}}{5}$. Đáp án: a) Đúng, b) Đúng, c) Đúng, d) Sai.',
  },
  {
    id: 'g11-toan-hinh-23',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Đường trung bình và tính chất song song trong tứ diện',
    trapTag: 'Tính nửa chu vi thay vì chu vi cả 4 cạnh tứ giác MNPQ',
    title: 'Tính chu vi hình bình hành tạo bởi trung điểm bốn cạnh của tứ diện',
    question:
      'Cho tứ diện $ABCD$ có độ dài hai cạnh đối $AB = 12$ và $CD = 8$. Gọi $M, N, P, Q$ lần lượt là trung điểm của các cạnh $AC, BC, BD, AD$. Tính chu vi của tứ giác $MNPQ$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '20',
    explanation:
      'Theo tính chất đường trung bình của các tam giác $ABC, ABD, BCD, ACD$, ta có $MN = PQ = \\frac{1}{2}AB = 6$ và $NP = QM = \\frac{1}{2}CD = 4$ (hơn nữa $MN \\parallel PQ$ nên $MNPQ$ là hình bình hành). Chu vi của $MNPQ$ là $6 + 4 + 6 + 4 = 20$.',
  },
  {
    id: 'g11-toan-hinh-24',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 10,
    bloomLevel: BloomLevel.VAN_DUNG,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Thiết diện song song với hai đường thẳng chéo nhau trong tứ diện đều',
    trapTag: 'Quên tính chất hai cạnh đối vuông góc trong tứ diện đều nên không nhận ra hình vuông',
    title: 'Tính diện tích thiết diện song song với hai cạnh đối của tứ diện đều',
    question:
      'Cho tứ diện đều $ABCD$ có tất cả các cạnh bằng $6$. Gọi $M$ là trung điểm của cạnh $AC$. Mặt phẳng $(\\alpha)$ đi qua $M$ và song song với cả hai đường thẳng $AB$ và $CD$. Tính diện tích thiết diện của tứ diện $ABCD$ cắt bởi mặt phẳng $(\\alpha)$.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '9',
    explanation:
      'Mặt phẳng $(\\alpha)$ cắt các cạnh $BC, BD, AD$ lần lượt tại các trung điểm $N, P, Q$. Suy ra $MN = PQ = \\frac{1}{2}AB = 3$ và $NP = QM = \\frac{1}{2}CD = 3$. Trong tứ diện đều $ABCD$, hai cạnh đối $AB \\perp CD$, suy ra $MN \\perp NP$. Vậy thiết diện $MNPQ$ là hình vuông cạnh $3$, có diện tích bằng $3^2 = 9$.',
  },

  // --- VẬN DỤNG CAO (2 SINGLE_CHOICE, 1 TRUE_FALSE, 5 SHORT_ANSWER) ---
  {
    id: 'g11-toan-hinh-25',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 10,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Giao điểm và định lí Thalès trong hình lăng trụ',
    trapTag: 'Nhầm tỉ số A\'M/B\'N thành AM/BN',
    title: 'Tính tỉ số EA\'/EB\' khi mặt phẳng (CMN) cắt đường thẳng A\'B\' của lăng trụ',
    question:
      'Cho hình lăng trụ tam giác $ABC.A\'B\'C\'$. Gọi $M$ là trung điểm của cạnh $AA\'$ và $N$ là điểm thuộc cạnh $BB\'$ sao cho $BN = 2NB\'$. Mặt phẳng $(CMN)$ cắt đường thẳng $A\'B\'$ tại điểm $E$. Tỉ số $\\frac{EA\'}{EB\'}$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\frac{2}{3}$' },
      { key: 'B', content: '$\\frac{3}{2}$' },
      { key: 'C', content: '$2$' },
      { key: 'D', content: '$3$' },
    ],
    correctChoice: 'B',
    explanation:
      'Trong mặt phẳng $(ABB\'A\')$, đường thẳng $MN$ cắt $A\'B\'$ tại $E$ (chính là giao điểm của $A\'B\'$ với $(CMN)$). Vì $A\'M \\parallel B\'N$, theo định lí Thalès ta có $\\frac{EA\'}{EB\'} = \\frac{A\'M}{B\'N} = \\frac{\\frac{1}{2}AA\'}{\\frac{1}{3}BB\'} = \\frac{3}{2}$. Chọn B.',
  },
  {
    id: 'g11-toan-hinh-26',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 7,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SINGLE_CHOICE,
    topicTag: 'Góc nhị diện giữa hai mặt bên của hình chóp',
    trapTag: 'Nhầm góc nhị diện tù 120 độ với góc giữa hai mặt phẳng 60 độ',
    title: 'Tính côsin của góc phẳng nhị diện [B, SC, D]',
    question:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình vuông cạnh $a$, cạnh bên $SA \\perp (ABCD)$ và $SA = a$. Gọi $\\varphi$ là số đo góc phẳng nhị diện $[B, SC, D]$. Giá trị của $\\cos\\varphi$ bằng:',
    defaultPoints: 0.25,
    choices: [
      { key: 'A', content: '$\\frac{1}{2}$' },
      { key: 'B', content: '$-\\frac{1}{2}$' },
      { key: 'C', content: '$\\frac{\\sqrt{3}}{2}$' },
      { key: 'D', content: '$-\\frac{\\sqrt{3}}{2}$' },
    ],
    correctChoice: 'B',
    explanation:
      'Kẻ $BH \\perp SC$ tại $H$. Do tính đối xứng qua $(SAC)$ nên $DH \\perp SC$ tại $H$, suy ra góc phẳng nhị diện $[B, SC, D]$ là $\\widehat{BHD}$. Trong $\\triangle SBC$ vuông tại $B$ ($SB = a\\sqrt{2}, BC = a, SC = a\\sqrt{3}$), ta có $BH = DH = \\frac{SB \\cdot BC}{SC} = a\\sqrt{\\frac{2}{3}}$. Áp dụng định lí côsin trong $\\triangle BHD$ ($BD = a\\sqrt{2}$): $\\cos\\varphi = \\frac{BH^2 + DH^2 - BD^2}{2 \\cdot BH \\cdot DH} = \\frac{\\frac{2}{3} + \\frac{2}{3} - 2}{\\frac{4}{3}} = -\\frac{1}{2}$. Chọn B.',
  },
  {
    id: 'g11-toan-hinh-27',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.TRUE_FALSE,
    topicTag: 'Trọng tâm, giao điểm và thiết diện hình thang trong hình chóp',
    trapTag: 'Ngộ nhận thiết diện ABMN là hình bình hành mà không kiểm tra độ dài MN = AB/2',
    title: 'Bài toán tổng hợp giao điểm và thiết diện mặt phẳng (ABM)',
    question:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình bình hành tâm $O$. Gọi $M$ là trung điểm của cạnh $SC$, $I$ là giao điểm của đường thẳng $AM$ và mặt phẳng $(SBD)$. Xét tính đúng sai của các mệnh đề sau:',
    defaultPoints: 1.0,
    statements: [
      {
        subId: 'a',
        statement: 'Điểm $I$ là trọng tâm của tam giác $SAC$.',
        isCorrect: true,
        explain:
          'Trong $(SAC)$, $AM$ và $SO$ đều là hai đường trung tuyến của $\\triangle SAC$, nên giao điểm $I = AM \\cap SO$ là trọng tâm $\\triangle SAC$.',
      },
      {
        subId: 'b',
        statement: 'Tỉ số $\\frac{AI}{AM} = \\frac{2}{3}$.',
        isCorrect: true,
        explain: 'Vì $I$ là trọng tâm của $\\triangle SAC$ và $AM$ là trung tuyến nên $\\frac{AI}{AM} = \\frac{2}{3}$.',
      },
      {
        subId: 'c',
        statement: 'Giao điểm $N$ của đường thẳng $BI$ với cạnh $SD$ là trung điểm của cạnh $SD$.',
        isCorrect: true,
        explain:
          'Trong $\\triangle SBD$, $SO$ là trung tuyến và $SI = \\frac{2}{3}SO$ nên $I$ cũng là trọng tâm $\\triangle SBD$. Do đó $BI$ đi qua trung điểm $N$ của $SD$.',
      },
      {
        subId: 'd',
        statement: 'Thiết diện của hình chóp cắt bởi mặt phẳng $(ABM)$ là một hình bình hành.',
        isCorrect: false,
        explain:
          'Thiết diện là tứ giác $ABMN$ có $MN \\parallel CD \\parallel AB$ nhưng $MN = \\frac{1}{2}CD = \\frac{1}{2}AB$, nên $ABMN$ là hình thang, không phải hình bình hành.',
      },
    ],
    explanation:
      '$I$ đồng thời là trọng tâm của $\\triangle SAC$ và $\\triangle SBD$, kéo theo $N$ là trung điểm $SD$ và thiết diện $ABMN$ là hình thang. Đáp án: a) Đúng, b) Đúng, c) Đúng, d) Sai.',
  },
  {
    id: 'g11-toan-hinh-28',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 4,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Định lí Menelaus tính tỉ số đoạn thẳng trong không gian',
    trapTag: 'Nhầm tỉ số SI/IO = 4 với tỉ số SI/SO = 4/5',
    title: 'Tính tỉ số SI/SO khi đường thẳng AM cắt mặt phẳng (SBD)',
    question:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình bình hành tâm $O$. Gọi $M$ là điểm thuộc cạnh $SC$ sao cho $SM = 2MC$. Đường thẳng $AM$ cắt mặt phẳng $(SBD)$ tại điểm $I$. Tính tỉ số $\\frac{SI}{SO}$ (viết kết quả dưới dạng số thập phân).',
    defaultPoints: 0.5,
    shortAnswerCorrect: '0.8',
    explanation:
      'Trong mặt phẳng $(SAC)$, $I = AM \\cap SO$. Áp dụng định lí Menelaus cho $\\triangle SOC$ với cát tuyến $A, I, M$: $\\frac{IS}{IO} \\cdot \\frac{AO}{AC} \\cdot \\frac{MC}{MS} = 1$. Do $\\frac{AO}{AC} = \\frac{1}{2}$ và $\\frac{MC}{MS} = \\frac{1}{2}$, ta được $\\frac{IS}{IO} = 4 \\Rightarrow \\frac{SI}{SO} = \\frac{4}{4 + 1} = \\frac{4}{5} = 0{,}8$.',
  },
  {
    id: 'g11-toan-hinh-29',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 10,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Diện tích thiết diện song song với mặt đáy hình thang vuông',
    trapTag: 'Nhân diện tích đáy với 3/4 thay vì (3/4)^2 = 9/16',
    title: 'Tính diện tích thiết diện cắt bởi mặt phẳng song song với đáy hình thang vuông',
    question:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình thang vuông tại $A$ và $D$ với $AB = 6$, $CD = 2$ và $AD = 4$. Gọi $M$ là điểm thuộc cạnh $SA$ sao cho $SM = \\frac{3}{4}SA$. Mặt phẳng $(\\alpha)$ đi qua $M$ và song song với mặt phẳng $(ABCD)$ cắt hình chóp theo một thiết diện có diện tích bằng bao nhiêu?',
    defaultPoints: 0.5,
    shortAnswerCorrect: '9',
    explanation:
      'Diện tích đáy là $S_{ABCD} = \\frac{(AB + CD) \\cdot AD}{2} = \\frac{(6 + 2) \\cdot 4}{2} = 16$. Vì $(\\alpha) \\parallel (ABCD)$ và $\\frac{SM}{SA} = \\frac{3}{4}$, thiết diện đồng dạng với đáy $ABCD$ theo tỉ số $k = \\frac{3}{4}$. Do đó diện tích thiết diện là $S = k^2 \\cdot S_{ABCD} = \\left(\\frac{3}{4}\\right)^2 \\cdot 16 = 9$.',
  },
  {
    id: 'g11-toan-hinh-30',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 7,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Góc giữa đường thẳng và mặt phẳng khi có mặt bên vuông góc đáy',
    trapTag: 'Lấy nhầm chân đường cao tại đỉnh A thay vì trung điểm H của AB',
    title: 'Tính tan^2(alpha) góc giữa SC và mặt đáy khi mặt bên (SAB) vuông góc đáy',
    question:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình vuông cạnh $2$, tam giác $SAB$ đều và nằm trong mặt phẳng vuông góc với mặt phẳng đáy $(ABCD)$. Gọi $\\alpha$ là góc giữa đường thẳng $SC$ và mặt phẳng $(ABCD)$. Tính giá trị của $\\tan^2\\alpha$ (viết kết quả dưới dạng số thập phân).',
    defaultPoints: 0.5,
    shortAnswerCorrect: '0.6',
    explanation:
      'Gọi $H$ là trung điểm $AB$. Vì $\\triangle SAB$ đều cạnh $2$ và $(SAB) \\perp (ABCD)$ theo giao tuyến $AB$ nên $SH \\perp (ABCD)$ và $SH = \\sqrt{3}$. Hình chiếu của $SC$ lên $(ABCD)$ là $HC$, nên $\\alpha = \\widehat{SCH}$. Trong $\\triangle HBC$ vuông tại $B$ ($HB = 1, BC = 2$), ta có $HC = \\sqrt{1^2 + 2^2} = \\sqrt{5}$. Suy ra $\\tan^2\\alpha = \\frac{SH^2}{HC^2} = \\frac{3}{5} = 0{,}6$.',
  },
  {
    id: 'g11-toan-hinh-31',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 11,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Khoảng cách giữa hai đường thẳng chéo nhau',
    trapTag: 'Quên quy đổi d(AD, SB) về d(A, (SBC)) thông qua mặt phẳng song song',
    title: 'Tính khoảng cách giữa hai đường thẳng chéo nhau AD và SB',
    question:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình vuông cạnh $6$, cạnh bên $SA \\perp (ABCD)$ và $SA = 8$. Tính khoảng cách giữa hai đường thẳng chéo nhau $AD$ và $SB$ (viết kết quả dưới dạng số thập phân).',
    defaultPoints: 0.5,
    shortAnswerCorrect: '4.8',
    explanation:
      'Vì $AD \\parallel BC$ và $BC \\subset (SBC)$ nên $AD \\parallel (SBC)$, suy ra $d(AD, SB) = d\\bigl(AD, (SBC)\\bigr) = d\\bigl(A, (SBC)\\bigr)$. Do $BC \\perp (SAB)$, kẻ $AH \\perp SB$ tại $H$ thì $AH \\perp (SBC)$. Trong $\\triangle SAB$ vuông tại $A$ ($SA = 8, AB = 6 \\Rightarrow SB = 10$), ta có $AH = \\frac{SA \\cdot AB}{SB} = \\frac{8 \\cdot 6}{10} = 4{,}8$.',
  },
  {
    id: 'g11-toan-hinh-32',
    subject: 'toan-hoc',
    grade: 11,
    chapterId: 11,
    bloomLevel: BloomLevel.VAN_DUNG_CAO,
    questionFormat: QuestionFormat.SHORT_ANSWER,
    topicTag: 'Thể tích khối chóp cụt tứ giác đều',
    trapTag: 'Tính nhầm hình chiếu cạnh bên bằng hiệu cạnh đáy thay vì hiệu nửa đường chéo đáy',
    title: 'Tính thể tích khối chóp cụt tứ giác đều khi biết hai cạnh đáy và cạnh bên',
    question:
      'Cho khối chóp cụt tứ giác đều $ABCD.A\'B\'C\'D\'$ có cạnh đáy lớn $AB = 8$, cạnh đáy nhỏ $A\'B\' = 2$ và cạnh bên $AA\' = 3\\sqrt{6}$. Tính thể tích của khối chóp cụt đều đó.',
    defaultPoints: 0.5,
    shortAnswerCorrect: '168',
    explanation:
      'Gọi $O, O\'$ là tâm hai đáy. Ta có $OA = 4\\sqrt{2}$ và $O\'A\' = \\sqrt{2}$. Hạ $A\'H \\perp OA$ thì $AH = OA - O\'A\' = 3\\sqrt{2}$, suy ra chiều cao $h = A\'H = \\sqrt{AA\'^2 - AH^2} = \\sqrt{54 - 18} = 6$. Diện tích hai đáy là $S_1 = 8^2 = 64$ và $S_2 = 2^2 = 4$. Thể tích khối chóp cụt đều là $V = \\frac{1}{3}h\\left(S_1 + S_2 + \\sqrt{S_1 S_2}\\right) = \\frac{1}{3} \\cdot 6 \\cdot (64 + 4 + 16) = 168$.',
  },
];
