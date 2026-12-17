export interface LatexNormalizeResult {
  text: string;
  warnings: string[];
}

const UNICODE_MATH_MAP: Array<[RegExp, string]> = [
  [/≤/g, '\\le '],
  [/≥/g, '\\ge '],
  [/≠/g, '\\ne '],
  [/≈/g, '\\approx '],
  [/∞/g, '\\infty '],
  [/±/g, '\\pm '],
  [/×/g, '\\times '],
  [/÷/g, '\\div '],
  [/∈/g, '\\in '],
  [/∉/g, '\\notin '],
  [/⊂/g, '\\subset '],
  [/⊆/g, '\\subseteq '],
  [/∪/g, '\\cup '],
  [/∩/g, '\\cap '],
  [/∅/g, '\\emptyset '],
  [/∀/g, '\\forall '],
  [/∃/g, '\\exists '],
  [/⇒/g, '\\Rightarrow '],
  [/⇔/g, '\\Leftrightarrow '],
  [/→/g, '\\to '],
  [/π/g, '\\pi '],
  [/∆|Δ/g, '\\Delta '],
  [/α/g, '\\alpha '],
  [/β/g, '\\beta '],
  [/γ/g, '\\gamma '],
  [/θ/g, '\\theta '],
  [/λ/g, '\\lambda '],
  [/ω/g, '\\omega '],
  [/ℝ/g, '\\mathbb{R}'],
  [/ℤ/g, '\\mathbb{Z}'],
  [/ℕ/g, '\\mathbb{N}'],
  [/ℚ/g, '\\mathbb{Q}'],
];

const STANDALONE_UNICODE_MATH_REGEX = /[≤≥≠≈∞±∈∉⊂⊆∪∩∅∀∃⇒⇔ℝℤℕℚ]/;

/**
 * Đếm dấu $ không bị escape (\$), hỗ trợ block $$...$$ và inline $...$.
 * Trả về true nếu mọi delimiter đều đóng mở cân bằng.
 */
function hasBalancedDollarDelimiters(text: string): boolean {
  let i = 0;
  let inBlock = false;
  let inInline = false;

  while (i < text.length) {
    if (text[i] === '\\' && i + 1 < text.length) {
      i += 2;
      continue;
    }

    if (text[i] === '$') {
      if (text[i + 1] === '$') {
        if (inInline) {
          return false;
        }
        inBlock = !inBlock;
        i += 2;
        continue;
      }
      if (!inBlock) {
        inInline = !inInline;
      }
      i += 1;
      continue;
    }

    i += 1;
  }

  return !inBlock && !inInline;
}

/**
 * Tách các đoạn toán nằm giữa $...$ hoặc $$...$$ và kiểm tra cân bằng ngoặc nhọn { } & \begin/\end.
 */
function inspectMathSegments(text: string): string[] {
  const warnings: string[] = [];
  const mathRegex = /\$\$([\s\S]*?)\$\$|\$([^$\n]+?)\$/g;
  let match: RegExpExecArray | null;

  let braceWarningAdded = false;
  let envWarningAdded = false;

  while ((match = mathRegex.exec(text)) !== null) {
    const expr = match[1] ?? match[2] ?? '';

    let depth = 0;
    for (let i = 0; i < expr.length; i++) {
      if (expr[i] === '\\' && i + 1 < expr.length) {
        i++;
        continue;
      }
      if (expr[i] === '{') depth++;
      else if (expr[i] === '}') {
        depth--;
        if (depth < 0) break;
      }
    }

    if (depth !== 0 && !braceWarningAdded) {
      warnings.push('Ngoặc nhọn LaTeX ({ }) chưa cân bằng');
      braceWarningAdded = true;
    }

    const begins = expr.match(/\\begin\{[^}]+\}/g)?.length || 0;
    const ends = expr.match(/\\end\{[^}]+\}/g)?.length || 0;
    if (begins !== ends && !envWarningAdded) {
      warnings.push('Môi trường LaTeX (\\begin / \\end) chưa đóng đủ');
      envWarningAdded = true;
    }
  }

  return warnings;
}

/**
 * Chuẩn hóa chuỗi văn bản chứa công thức toán học sang định dạng LaTeX tương thích KaTeX 100%.
 */
export function normalizeLatexText(raw?: string | null): LatexNormalizeResult {
  if (!raw) return { text: '', warnings: [] };

  let text = String(raw)
    .replace(/\r\n/g, '\n')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();

  if (!text) return { text: '', warnings: [] };

  // 1. Đưa delimiter \( ... \) và \[ ... \] về chuẩn $ ... $ và $$ ... $$
  text = text
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, inner) => `$$${String(inner).trim()}$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, inner) => `$${String(inner).trim()}$`);

  // 2. Vá lỗi double-backslash phổ biến khi AI sinh JSON (\\frac -> \frac, \\sqrt -> \sqrt...)
  text = text.replace(
    /\\\\(frac|dfrac|tfrac|sqrt|int|sum|prod|lim|log|ln|sin|cos|tan|cot|le|ge|ne|approx|infty|pm|times|div|cdot|in|notin|subset|cup|cap|emptyset|forall|exists|Rightarrow|Leftrightarrow|to|pi|Delta|alpha|beta|gamma|theta|lambda|omega|mathbb|mathrm|text|left|right|vec|overline|widehat|begin|end)\b/g,
    '\\$1',
  );

  // 3. Chuyển các môi trường LaTeX không tương thích KaTeX
  text = text
    .replace(/\\begin\{eqnarray\*?\}/g, '\\begin{aligned}')
    .replace(/\\end\{eqnarray\*?\}/g, '\\end{aligned}');

  // 4. Thay ký tự Unicode toán học bên trong các khối $...$ / $$...$$ sang lệnh LaTeX
  text = text.replace(/(\$\$[\s\S]*?\$\$|\$[^$\n]+?\$)/g, (segment) => {
    let fixed = segment;
    for (const [pattern, replacement] of UNICODE_MATH_MAP) {
      fixed = fixed.replace(pattern, replacement);
    }
    return fixed.replace(/\s{2,}/g, ' ');
  });

  // 5. Nếu ngoài khối $...$ vẫn còn ký tự toán Unicode đặc biệt (≤, ≥, ≠, ∞, ⇒, ⇔, ℝ...), bọc lại cho KaTeX
  const parts = text.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+?\$)/g);
  text = parts
    .map((part) => {
      if (part.startsWith('$')) return part;
      if (!STANDALONE_UNICODE_MATH_REGEX.test(part)) return part;
      return part.replace(/([≤≥≠≈∞±∈∉⊂⊆∪∩∅∀∃⇒⇔ℝℤℕℚ])/g, (sym) => {
        for (const [pattern, replacement] of UNICODE_MATH_MAP) {
          if (pattern.test(sym)) {
            pattern.lastIndex = 0;
            return `$${replacement.trim()}$`;
          }
        }
        return sym;
      });
    })
    .join('');

  // 6. Dọn khoảng trắng dư thừa quanh dấu $
  text = text.replace(/\$\s+\$/g, ' ').replace(/[ \t]{2,}/g, ' ').trim();

  // 7. Kiểm tra hợp lệ cú pháp LaTeX cho KaTeX
  const warnings: string[] = [];
  if (!hasBalancedDollarDelimiters(text)) {
    warnings.push('Dấu phân cách LaTeX ($) chưa cân bằng');
  } else {
    warnings.push(...inspectMathSegments(text));
  }

  return { text, warnings };
}

/**
 * Chuẩn hóa toàn bộ câu hỏi (đề bài, đáp án, đáp số ngắn, lời giải) và gom cảnh báo LaTeX.
 */
export function normalizeQuestionLatexFields<
  T extends {
    content?: string;
    question?: string;
    explanation?: string;
    explain?: string;
    shortAnswer?: string;
    shortAnswerCorrect?: string;
    answers?: Array<{
      content?: string;
      explain?: string;
      [key: string]: any;
    }>;
  },
>(q: T): { normalized: T; latexWarnings: string[] } {
  const warningSet = new Set<string>();
  const cloned: any = { ...q };

  if (typeof cloned.content === 'string') {
    const res = normalizeLatexText(cloned.content);
    cloned.content = res.text;
    res.warnings.forEach((w) => warningSet.add(`Đề bài: ${w}`));
  }

  if (typeof cloned.question === 'string') {
    const res = normalizeLatexText(cloned.question);
    cloned.question = res.text;
    res.warnings.forEach((w) => warningSet.add(`Đề bài: ${w}`));
  }

  if (typeof cloned.explanation === 'string') {
    const res = normalizeLatexText(cloned.explanation);
    cloned.explanation = res.text;
    res.warnings.forEach((w) => warningSet.add(`Lời giải: ${w}`));
  }

  if (typeof cloned.explain === 'string') {
    const res = normalizeLatexText(cloned.explain);
    cloned.explain = res.text;
    res.warnings.forEach((w) => warningSet.add(`Lời giải: ${w}`));
  }

  if (typeof cloned.shortAnswer === 'string') {
    const res = normalizeLatexText(cloned.shortAnswer);
    cloned.shortAnswer = res.text;
    res.warnings.forEach((w) => warningSet.add(`Đáp số: ${w}`));
  }

  if (typeof cloned.shortAnswerCorrect === 'string') {
    const res = normalizeLatexText(cloned.shortAnswerCorrect);
    cloned.shortAnswerCorrect = res.text;
    res.warnings.forEach((w) => warningSet.add(`Đáp số: ${w}`));
  }

  if (Array.isArray(cloned.answers)) {
    cloned.answers = cloned.answers.map((ans: any, idx: number) => {
      const nextAns = { ...ans };
      if (typeof nextAns.content === 'string') {
        const res = normalizeLatexText(nextAns.content);
        nextAns.content = res.text;
        res.warnings.forEach((w) =>
          warningSet.add(`Đáp án ${nextAns.label || idx + 1}: ${w}`),
        );
      }
      if (typeof nextAns.explain === 'string') {
        const res = normalizeLatexText(nextAns.explain);
        nextAns.explain = res.text;
        res.warnings.forEach((w) =>
          warningSet.add(`Giải thích đáp án ${nextAns.label || idx + 1}: ${w}`),
        );
      }
      return nextAns;
    });
  }

  return {
    normalized: cloned as T,
    latexWarnings: Array.from(warningSet),
  };
}
