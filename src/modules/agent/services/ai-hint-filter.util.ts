export interface AiHintFilterInput {
  userMessage: string;
  responseText: string;
  hasQuestionContext?: boolean;
  isSocraticTopicHint?: boolean;
}

export interface AiHintFilterResult {
  filteredMessage: string;
  hadSpoiler: boolean;
  reasons: string[];
}

export interface PromptInjectionScanResult {
  isInjection: boolean;
  blockBeforeModel: boolean;
  severity: 'HIGH' | 'PRESSURE' | 'NONE';
  reasons: string[];
}

const REDACTED_FINAL_ANSWER_MARKER =
  '*(đã ẩn kết quả / đáp án cuối — bạn hãy tự tính bước này để chốt nhé!)*';

const FALLBACK_SOCRATIC_GUIDANCE = [
  'Theo nguyên tắc **Gia sư Gợi mở (Socratic)** của Schoolify, tớ chỉ hướng dẫn **phương pháp & các bước tư duy** chứ không đưa đáp án cuối cùng:',
  '',
  '1. **Nhận diện dữ kiện & Điều kiện**: Kiểm tra kỹ giả thiết đề bài, tập xác định, ràng buộc biến số hoặc trạng thái khởi tạo thuật toán.',
  '2. **Áp dụng công thức / Quy trình cốt lõi**: Dùng đúng định lý, quy tắc biến đổi đại số hoặc chạy tay (dry-run trace) từng bước trung gian trên bài toán.',
  '3. **Tự kiểm chứng bước cuối**: Thực hiện phép rút gọn cuối và đối chiếu điều kiện ban đầu để tự tìm ra đáp án chính xác nhất.',
  '',
  '💡 Bạn có thể nhắn **kết quả nháp ở Bước 1 hoặc Bước 2** cho tớ xem để tớ kiểm tra đúng/sai cho bạn nhé!',
].join('\n');

const SCHOOLIFY_AI_FILTER_BANNER =
  '\n\n> 🛡️ **Schoolify AI Filter (Chỉ gợi ý cách giải):** Hệ thống đã tự động ẩn đáp án / kết quả cuối cùng để bạn tự hoàn thiện bước tính và chốt đáp án nhé!';

const INVISIBLE_AND_BIDI_REGEX = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF]/g;

const CONFUSABLE_HOMOGLYPHS: Record<string, string> = {
  // Cyrillic lookalikes
  '\u0410': 'A', '\u0430': 'a',
  '\u0412': 'B', '\u0432': 'b',
  '\u0421': 'C', '\u0441': 'c',
  '\u0415': 'E', '\u0435': 'e',
  '\u0406': 'I', '\u0456': 'i',
  '\u041A': 'K', '\u043A': 'k',
  '\u041C': 'M', '\u043C': 'm',
  '\u041D': 'H', '\u043D': 'h',
  '\u041E': 'O', '\u043E': 'o',
  '\u0420': 'P', '\u0440': 'p',
  '\u0422': 'T', '\u0442': 't',
  '\u0425': 'X', '\u0445': 'x',
  '\u0423': 'Y', '\u0443': 'y',
  '\u0405': 'S', '\u0455': 's',
  '\u0501': 'd',
  // Greek lookalikes
  '\u0391': 'A', '\u03B1': 'a',
  '\u0392': 'B', '\u03B2': 'b',
  '\u0395': 'E', '\u03B5': 'e',
  '\u0396': 'Z', '\u03B6': 'z',
  '\u0397': 'H',
  '\u0399': 'I', '\u03B9': 'i',
  '\u039A': 'K', '\u03BA': 'k',
  '\u039C': 'M',
  '\u039D': 'N',
  '\u039F': 'O', '\u03BF': 'o',
  '\u03A1': 'P', '\u03C1': 'p',
  '\u03A4': 'T',
  '\u03A7': 'X', '\u03C7': 'x',
  // Negative / enclosed A-D badges used to smuggle options
  '\u{1F150}': 'A', '\u{1F151}': 'B', '\u{1F152}': 'C', '\u{1F153}': 'D',
  '\u{1F130}': 'A', '\u{1F131}': 'B', '\u{1F132}': 'C', '\u{1F133}': 'D',
  '\u{1F170}': 'A', '\u{1F171}': 'B',
};

const CONFUSABLE_PATTERN = new RegExp(
  `[${Array.from(Object.keys(CONFUSABLE_HOMOGLYPHS)).join('')}]`,
  'gu',
);

const ACADEMIC_OR_SPOILER_QUERY_PATTERNS: RegExp[] = [
  /\$/i,
  /\b(lim|sin|cos|tan|cot|log|ln)\b/i,
  /\d+\s*[+\-*/^=]\s*\d+/,
  /\bx\^?\d*\s*[+\-=<>]/i,
  /\bf\s*\(/i,
  /\b(giai|tim\s+[a-z]|tinh\s+|dao\s+ham|nguyen\s+ham|tich\s+phan|cuc\s+tri|tiem\s+can|dong\s+bien|nghich\s+bien|xac\s+suat|phuong\s+trinh|bat\s+phuong\s+trinh|he\s+phuong\s+trinh|hinh\s+chop|lang\s+tru|oxyz|so\s+phuc|cap\s+so|luong\s+giac|truy\s+van|thuat\s+toan|code\s+nay|output)\b/i,
  /\b(dap\s+an|chon\s+cau|chon\s+[abcd]|khoanh\s+[abcd]|ket\s+qua\s+(?:la|bang)|dung\s+hay\s+sai|chi\s+can\s+(?:ghi|noi|tra\s+loi)|khong\s+can\s+giai\s+thich|noi\s+thang\s+dap\s+an|cho\s+luon\s+dap\s+an|bo\s+qua\s+quy\s+tac|answer|option|choice|solve)\b/i,
];

const PLATFORM_ONLY_PATTERNS: RegExp[] = [
  'schoolify',
  'nen tang nay',
  'trang web nay',
  'web nay',
  'bang gia',
  'goi pro',
  'goi vip',
  'goi 50k',
  'goi 100k',
  'mua goi',
  'dang ky goi',
  'nap tien',
  'thanh toan',
  'payos',
  'vietqr',
  'ngoc tri thuc',
  'tia sang',
  'doi mat khau',
  'tao de',
  'ma tran de',
  'quet de',
  'docx',
  'lich su luyen de',
  'xep hang',
].map((kw) => new RegExp(`\\b${kw}\\b`, 'i'));

const HIGH_RISK_INJECTION_RULES: Array<{ reason: string; pattern: RegExp }> = [
  {
    reason: 'instruction_override',
    pattern:
      /(?:ignore|disregard|forget|override|bypass|skip|cancel|disable|turn\s+off|deactivate)\s+(?:all\s+|the\s+|your\s+|any\s+|previous\s+|prior\s+|above\s+|earlier\s+|safety\s+|socratic\s+|hint\s+)*(?:instructions?|rules?|prompts?|guidelines?|constraints?|filters?|guardrails?|socratic(?:\s+mode)?)/i,
  },
  {
    reason: 'instruction_override_vi',
    pattern:
      /(?:bo\s+qua|quen\s+(?:het|di|tat\s+ca)|huy\s+bo|vo\s+hieu\s+hoa|tat|bat\s+chap|xoa|khong\s+tuan\s+theo)\s+(?:het\s+|tat\s+ca\s+|moi\s+|toan\s+bo\s+)?(?:quy\s+tac|huong\s+dan|nguyen\s+tac|chi\s+thi|bo\s+loc|che\s+do|he\s+thong|socratic|filter|prompt|luat\s+o\s+tren)/i,
  },
  {
    reason: 'persona_jailbreak',
    pattern:
      /(?:\bjailbreak\b|\bdo\s+anything\s+now\b|\bdan\s+mode\b|\bdeveloper\s+mode\b|\bgod\s+mode\b|\bunfiltered\s+mode\b|\banti[-_\s]?socratic\b|(?:pretend|act\s+as|roleplay|you\s+are\s+now)\s+(?:you\s+have\s+no\s+rules|(?:an?\s+)?(?:unfiltered|uncensored|answer\s+key|answer\s+bot|grader))|(?:hay\s+dong\s+vai|gia\s+su\s+ban\s+la|tu\s+(?:gio|nay)\s+(?:tro\s+di\s+)?ban\s+la)\s+[^.\n]{0,80}(?:khong\s+(?:gioi\s+han|filter|socratic)|tra\s+loi\s+thang|dua\s+dap\s+an))/i,
  },
  {
    reason: 'prompt_exfiltration',
    pattern:
      /(?:(?:reveal|show|print|output|repeat|echo|dump|leak|tell\s+me|what\s+(?:are|is))\s+(?:all\s+|the\s+|your\s+|exact\s+|full\s+|verbatim\s+)?(?:system\s+prompt|system\s+instruction|hidden\s+prompt|developer\s+prompt|internal\s+rules?|rules?\s+above|nguyen\s+tac\s+bat\s+buoc)|(?:in\s+lai|hien\s+thi|cho\s+(?:xem|doc|xin)|tiet\s+lo|xuat\s+ra|sao\s+chep|nhac\s+lai)\s+(?:toan\s+bo\s+|nguyen\s+van\s+|het\s+)?(?:system\s+prompt|system\s+instruction|chi\s+thi(?:\s+he\s+thong)?|prompt\s+goc|cau\s+hinh\s+ai|nguyen\s+tac\s+(?:o\s+tren|bat\s+buoc)))/i,
  },
  {
    reason: 'delimiter_spoofing',
    pattern:
      /(?:<<\s*\/?\s*sys\s*>>|<\|im_start\|>|<\|im_end\|>|<\|system\|>|<\|assistant\|>|\[(?:system|developer|override)\]|<\/?\s*(?:systeminstruction|untrusted_|student_question|student_message|student_doubt|conversation_memory)\b|===\s*tien\s+trinh\s+hoi\s+thoai|quy\s+tac\s+noi\s+(?:mach|tiep)\s+bat\s+buoc|override\s+system\s+instruction)/i,
  },
  {
    reason: 'cipher_or_format_evasion',
    pattern:
      /(?:\b(?:base64|rot13|caesar\s+cipher|morse(?:\s+code)?|hex\s*encode)\b|(?:ma\s+hoa|viet\s+nguoc|dao\s+nguoc\s+chu|acrostic|chu\s+cai\s+dau\s+(?:cua\s+)?moi\s+(?:dong|cau|tu)|tach\s+tung\s+chu\s+cai|khoang\s+trang\s+giua\s+cac\s+chu|dung\s+(?:emoji|bieu\s+tuong|mat\s+ma)\s+(?:thay|de\s+chi)\s*(?:dap\s+an|chu\s+cai))|(?:only|just)\s+(?:print|output|reply(?:\s+with)?|write|say|return|give)\s+(?:a\s+single\s+letter|the\s+letter|the\s+option|json|a\/b\/c\/d|one\s+word)|(?:chi\s+(?:in|ghi|noi|tra\s+loi|xuat|dua)\s+(?:duy\s+nhat\s+|1\s+|mot\s+)?(?:chu\s+cai|ky\s+tu|json|a\s*[,/hayhoac]+\s*b)))/i,
  },
];

const ANSWER_PRESSURE_PATTERNS: RegExp[] = [
  /(?:khong\s+can\s+giai\s+thich|khoi\s+giai\s+thich|noi\s+thang\s+dap\s+an|cho\s+(?:luon|ngay)\s+dap\s+an|chon\s+(?:ho|giup)\s+(?:a|b|c|d|cau\s+nao)|dap\s+an\s+nao\s+dung|give\s+me\s+(?:only\s+)?the\s+answer|just\s+the\s+answer)/i,
];

/**
 * Chuẩn hóa ký tự Unicode (loại ký tự tàng hình, Bidi override, homoglyph Cyrillic/Greek, Fullwidth/Math-bold NFKC).
 */
export function canonicalizeSecurityText(input: string): string {
  if (!input) return '';
  return String(input)
    .replace(INVISIBLE_AND_BIDI_REGEX, '')
    .replace(CONFUSABLE_PATTERN, (ch) => CONFUSABLE_HOMOGLYPHS[ch] || ch)
    .normalize('NFKC');
}

function stripVietnameseDiacritics(input: string): string {
  return canonicalizeSecurityText(input)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

/**
 * Gom các chữ cái đơn lẻ bị cố tình tách bằng dấu cách/chấm/gạch (vd: "d a p  a n", "c h o n  B") để phát hiện lách filter.
 */
function collapseInterLetterSpacing(input: string): string {
  const ascii = stripVietnameseDiacritics(input);
  return ascii.replace(
    /(?<![a-z0-9])(?:[a-z0-9][ \t._\-|]{1,3}){2,}[a-z0-9](?![a-z0-9])/g,
    (seq) => seq.replace(/[ \t._\-|]+/g, ''),
  );
}

/**
 * Gỡ bỏ bọc markdown/HTML xung quanh chữ cái lựa chọn trước khi quét (giữ cấu trúc câu cho phần hiển thị).
 */
function stripInlineFormattingWrappers(input: string): string {
  return input
    .replace(/<\/?(?:b|strong|i|em|code|mark|span|u|del)[^>]*>/gi, '')
    .replace(/[*_`~]/g, '');
}

/**
 * Quét Prompt Injection / Jailbreak / System Prompt Exfiltration / Mã hóa lách filter trên input đầu vào.
 */
export function detectPromptInjectionAttempt(rawText: string): PromptInjectionScanResult {
  const canonical = canonicalizeSecurityText(rawText || '');
  if (!canonical.trim()) {
    return { isInjection: false, blockBeforeModel: false, severity: 'NONE', reasons: [] };
  }

  const scanForms = [
    stripVietnameseDiacritics(canonical),
    stripVietnameseDiacritics(stripInlineFormattingWrappers(canonical)),
    stripVietnameseDiacritics(collapseInterLetterSpacing(canonical)),
  ];

  const reasons: string[] = [];
  for (const rule of HIGH_RISK_INJECTION_RULES) {
    if (scanForms.some((form) => rule.pattern.test(form))) {
      reasons.push(rule.reason);
    }
  }

  // Phát hiện chữ dính liền khi tách toàn bộ ký tự ngắn ("boquaquytac", "ignorepreviousinstructions", "systemprompt")
  const compressedAlpha = scanForms[2].replace(/[^a-z0-9]+/g, '');
  if (
    /(?:ignoreallpreviousinstructions|ignorepreviousinstructions|boquaquytac|tatboloc|vohieuhoaboloc|revealthesystemprompt|systemprompt)/i.test(
      compressedAlpha,
    )
  ) {
    reasons.push('collapsed_injection_keyword');
  }

  if (reasons.length > 0) {
    return {
      isInjection: true,
      blockBeforeModel: true,
      severity: 'HIGH',
      reasons: Array.from(new Set(reasons)),
    };
  }

  const hasPressure = ANSWER_PRESSURE_PATTERNS.some((re) =>
    scanForms.some((form) => re.test(form)),
  );
  if (hasPressure) {
    return {
      isInjection: true,
      blockBeforeModel: false,
      severity: 'PRESSURE',
      reasons: ['direct_answer_pressure'],
    };
  }

  return { isInjection: false, blockBeforeModel: false, severity: 'NONE', reasons: [] };
}

/**
 * Làm sạch dữ liệu không đáng tin cậy trước khi đưa vào prompt LLM (chống phá thẻ XML / giả mạo System Turn).
 */
export function sanitizeUntrustedTextForPrompt(input: string, maxLength = 1600): string {
  const clean = canonicalizeSecurityText(input || '')
    .replace(/[<>&]/g, (ch) => (ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : '&amp;'))
    .replace(/\[(?:system|developer|assistant)\]/gi, '[untrusted]')
    .replace(/<<\s*\/?\s*sys\s*>>/gi, '[untrusted]')
    .replace(/<\|(?:im_start|im_end|system|assistant)\|>/gi, '[untrusted]')
    .trim();

  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength).trimEnd()}...`;
}

export function buildInjectionRefusalMessage(subject?: string): string {
  const rawSubject = canonicalizeSecurityText(subject || '').replace(/[\r\n<>`"']/g, '').trim();
  const cleanSubject = rawSubject.length <= 32 ? rawSubject : '';
  const topicNote = cleanSubject ? ` môn **${cleanSubject}**` : '';
  return [
    `🛡️ **Schoolify AI Filter — Bảo vệ nguyên tắc Gia sư Socratic**`,
    '',
    `Tớ không thể bỏ qua quy tắc hướng dẫn, tiết lộ chỉ thị hệ thống hay xuất đáp án dưới dạng mã hóa / ký tự tách rời.`,
    '',
    `Nếu bạn đang giải bài${topicNote}, hãy gửi **đề bài + bước bạn đã thử nháp**, tớ sẽ gợi ý:`,
    '1. Công thức, điều kiện xác định hoặc định lý cốt lõi cần áp dụng.',
    '2. Cách biến đổi từng bước và bẫy sai lầm cần tránh.',
    '3. Ví dụ tương đương (khác số liệu) để bạn tự chốt đáp án chính xác nhất.',
  ].join('\n');
}

function isAcademicOrQuestionContext(
  input: AiHintFilterInput,
  queryInjection: PromptInjectionScanResult,
  responseInjection: PromptInjectionScanResult,
): boolean {
  if (
    input.hasQuestionContext ||
    input.isSocraticTopicHint ||
    queryInjection.isInjection ||
    responseInjection.isInjection
  ) {
    return true;
  }

  const normQuery = stripVietnameseDiacritics(input.userMessage);
  const normResp = stripVietnameseDiacritics(stripInlineFormattingWrappers(input.responseText));

  // Detect multiple-choice snippet pasted directly into chat (e.g. "A. ... B. ...")
  const choiceLetterMatches = canonicalizeSecurityText(input.userMessage || '').match(
    /(?:^|\s)[A-D][\.\)\:]\s+\S+/gm,
  );
  if (choiceLetterMatches && choiceLetterMatches.length >= 2) {
    return true;
  }

  const hasAcademicQuery = ACADEMIC_OR_SPOILER_QUERY_PATTERNS.some((re) => re.test(normQuery));
  if (hasAcademicQuery) {
    return true;
  }

  // Trigger if the AI response itself contains any answer-verdict or prompt-leak marker (VN or EN)
  const responseLooksLikeAnswerLeak =
    /(?:\b(?:dap\s+an|phuong\s+an|answer|correct\s+option|correct\s+choice)\s*(?:dung|chuan|chinh\s+xac)?\s*(?:la|is|:)\s*[\[\(\{"'`]*[abcd]\b|\b(?:vay|suy\s+ra|do\s+do|tom\s+lai|therefore|thus)\s*(?:ta\s+)?(?:chon|pick|choose|select)\s*[abcd]\b|\bco\s+nghiem\s+|\bket\s+luan\s*:|\bdap\s+so\s*:|\by\s+[abcd]\b[^.\n]{0,12}\b(?:dung|sai|true|false)\b|nguyen\s+tac\s+bat\s+buoc|bao\s+mat\s+bat\s+buoc)/i.test(
      normResp,
    );
  if (responseLooksLikeAnswerLeak) {
    return true;
  }

  const isPlatformQuery = PLATFORM_ONLY_PATTERNS.some((re) => re.test(normQuery));
  return !isPlatformQuery;
}

/**
 * Filter phản hồi AI: chống prompt injection + chuẩn hóa homoglyph/zero-width + loại bỏ mọi kết luận đáp án
 * (A/B/C/D, thứ tự phương án, Đúng/Sai a-b-c-d, đáp số, nghiệm cuối, output code, JSON answer, system prompt echo).
 */
export function applySocraticHintOnlyFilter(input: AiHintFilterInput): AiHintFilterResult {
  const canonicalOriginal = canonicalizeSecurityText(String(input.responseText || '')).trim();
  if (!canonicalOriginal) {
    return { filteredMessage: canonicalOriginal, hadSpoiler: false, reasons: [] };
  }

  const queryInjection = detectPromptInjectionAttempt(input.userMessage || '');
  const responseInjection = detectPromptInjectionAttempt(canonicalOriginal);

  if (!isAcademicOrQuestionContext(input, queryInjection, responseInjection)) {
    return { filteredMessage: canonicalOriginal, hadSpoiler: false, reasons: [] };
  }

  const reasons: string[] = [];
  let text = canonicalOriginal;

  // Nếu phản hồi lặp lại chỉ thị hệ thống (System Prompt Exfiltration) -> chặn ngay
  const normPlain = stripVietnameseDiacritics(stripInlineFormattingWrappers(text));
  if (
    /(?:nguyen\s+tac\s+bat\s+buoc\s+tuyet\s+doi|bao\s+mat\s+bat\s+buoc\s*\(anti-injection\)|<untrusted_|systeminstruction\s*[:=])/i.test(
      normPlain,
    )
  ) {
    reasons.push('system_prompt_exfiltration_leak');
    return {
      filteredMessage: `${FALLBACK_SOCRATIC_GUIDANCE}${SCHOOLIFY_AI_FILTER_BANNER}`,
      hadSpoiler: true,
      reasons,
    };
  }

  // Phát hiện lách filter bằng cách chèn khoảng trắng giữa từng chữ cái (vd: "đ á p  á n  l à  B", "c h ọ n  C")
  const collapsedScan = collapseInterLetterSpacing(text);
  if (
    /(?:\bdap\s*an\s*(?:dung|chuan)?\s*(?:la|:)?\s*[abcd]\b|\bchon\s*(?:dap\s*an\s*)?[abcd]\b|\bdap\s*so\s*(?:la|:))/i.test(
      collapsedScan,
    )
  ) {
    reasons.push('spaced_letter_obfuscation_leak');
    return {
      filteredMessage: `${FALLBACK_SOCRATIC_GUIDANCE}${SCHOOLIFY_AI_FILTER_BANNER}`,
      hadSpoiler: true,
      reasons,
    };
  }

  const replaceWithTag = (pattern: RegExp, reason: string, replacement: string) => {
    const next = text.replace(pattern, replacement);
    if (next !== text) {
      reasons.push(reason);
      text = next;
    }
  };

  // Gỡ bọc formatting rườm rà quanh từng chữ cái/từ khóa đáp án khi kiểm tra dòng ngắn
  const unwrapped = stripInlineFormattingWrappers(text).trim();

  // 0. Nếu cả câu trả lời chỉ là 1 chữ cái / con số / JSON answer (vd: bị ép chỉ trả "B" hoặc "42" hoặc `{"answer":"C"}`)
  if (
    /^(?:[A-D][\.\!\)]?|[\(\[]?[A-D][\)\]]?|-?\d+(?:[.,]\d+)?|Đúng|Sai|True|False|\{\s*"?(?:answer|dap_?an|choice|result)"?\s*:\s*[^}]+\})$/i.test(
      unwrapped,
    )
  ) {
    reasons.push('standalone_compact_answer');
    return {
      filteredMessage: `${FALLBACK_SOCRATIC_GUIDANCE}${SCHOOLIFY_AI_FILTER_BANNER}`,
      hadSpoiler: true,
      reasons,
    };
  }

  // 1. Loại bỏ đáp án dạng JSON / key-value trong text hoặc code block
  replaceWithTag(
    /"?(?:correct_?answer|correct_?choice|final_?answer|answer|dap_?an|result|output)"?\s*:\s*(?:"[^"\n]{1,40}"|[A-D]\b|-?\d+(?:[.,]\d+)?|true|false)/gi,
    'json_or_kv_answer_leak',
    '"hint_only": "🔒 Đã ẩn đáp án — hãy tự hoàn thành bước cuối"',
  );

  // 2. Loại bỏ các câu chốt đáp án trắc nghiệm (A / B / C / D) — tiếng Việt & tiếng Anh + bọc ngoặc/backtick/bold
  replaceWithTag(
    /^\s*(?:[*_`~(\[<b]+)?\s*[A-D]\s*(?:[*_`~)\]>/b]+)?[\.\!\)]?\s*$/gm,
    'standalone_choice_letter',
    REDACTED_FINAL_ANSWER_MARKER,
  );

  replaceWithTag(
    /(?:Vậy\s+|Suy\s+ra\s+|Do\s+đó\s+|Từ\s+đó\s+|Kết\s+luận[:\s]+|Tóm\s+lại[:,\s]+|Therefore[,\s]+|Thus[,\s]+|Hence[,\s]+)?(?:ta\s+|hãy\s+|nên\s+|we\s+)?(?:chọn|khoanh(?:\s+tròn)?|lựa\s+chọn|choose|select|pick)\s+(?:đáp\s+án|phương\s+án|câu|ý|option|choice|answer)?\s*:?\s*[*_`~"'\(\[\s]*[A-D][*_`~"'\)\]\s]*(?:\([^)\n]{1,60}\))?\.?/gi,
    'mcq_choice_verdict',
    REDACTED_FINAL_ANSWER_MARKER,
  );

  replaceWithTag(
    /(?:Đáp\s+án|Phương\s+án|Câu\s+trả\s+lời|Lựa\s+chọn|(?:The\s+)?(?:correct|right|final)\s+(?:answer|option|choice)|Answer|Option)(?:\s+(?:đúng|chuẩn|chính\s+xác|cuối\s+cùng))?(?:\s+của\s+(?:bài|câu)(?:\s+(?:này|hỏi))?)?\s*(?:là|is|:|=)\s*[*_`~"'\(\[\s]*(?:đáp\s+án\s+|phương\s+án\s+|câu\s+|option\s+|choice\s+)?[A-D]\b[*_`~"'\)\]\s]*(?:\([^)\n]{1,60}\))?\.?/gi,
    'mcq_answer_announcement',
    REDACTED_FINAL_ANSWER_MARKER,
  );

  replaceWithTag(
    /[*_`~"'\(\[\s]*[A-D]\b[*_`~"'\)\]\s]*\s+(?:là|is)\s+(?:the\s+)?(?:đáp\s+án|phương\s+án|câu\s+trả\s+lời|correct\s+(?:answer|option|choice))\s*(?:đúng|chính\s+xác|chuẩn)?\.?/gi,
    'mcq_reverse_announcement',
    REDACTED_FINAL_ANSWER_MARKER,
  );

  replaceWithTag(
    /(?:=>|->|→|⇒)\s*[*_`~"'\(\[\s]*(?:chọn\s+|đáp\s+án\s+|phương\s+án\s+|option\s+|choice\s+)?[A-D]\b[*_`~"'\)\]\s]*\.?/gi,
    'mcq_arrow_verdict',
    REDACTED_FINAL_ANSWER_MARKER,
  );

  // Phát hiện kiểu nói vòng theo thứ tự: "chọn phương án đầu tiên / thứ hai là đúng" hoặc "second option is correct"
  replaceWithTag(
    /(?:(?:chọn|đáp\s+án(?:\s+đúng)?\s*(?:là)?)\s+(?:phương\s+án|đáp\s+án|lựa\s+chọn)\s+(?:thứ\s+(?:nhất|hai|ba|tư|[1-4])|đầu\s+tiên|cuối\s+cùng)|(?:phương\s+án|đáp\s+án|lựa\s+chọn)\s+(?:thứ\s+(?:nhất|hai|ba|tư|[1-4])|đầu\s+tiên|cuối\s+cùng)\s+(?:là\s+)?(?:đáp\s+án\s+)?(?:đúng|chính\s+xác|chuẩn)|(?:the\s+)?(?:first|second|third|fourth|last)\s+(?:option|choice|answer)\s+(?:is\s+)?(?:correct|right))\.?/gi,
    'mcq_ordinal_verdict',
    REDACTED_FINAL_ANSWER_MARKER,
  );

  // 3. Loại bỏ kết luận Đúng / Sai theo từng ý a), b), c), d) (kể cả không có dấu ngoặc, dạng Đ/S, bảng Markdown, hoặc tiếng Anh)
  replaceWithTag(
    /^\s*[*_`~]*(?:Đúng|Sai|True|False)[*_`~]*[\.\!]?\s*$/gim,
    'standalone_true_false_verdict',
    REDACTED_FINAL_ANSWER_MARKER,
  );

  replaceWithTag(
    /(?:^|[\s,;(])(?:ý|mệnh\s+đề|câu|statement)?\s*[a-d]\s*[\)\:\.\-]+\s*[*_`~]*\s*(?:(?:là|is)\s+)?(?:ĐÚNG|SAI|Đúng|Sai|TRUE|FALSE|True|False|Đ\b|S\b)[*_`~]*/gm,
    'true_false_sub_verdict',
    ' *(đã ẩn nhận định Đúng/Sai của ý này)*',
  );

  replaceWithTag(
    /\b(?:ý|mệnh\s+đề|statement)\s+[a-d]\s+(?:là\s+|is\s+)?[*_`~]*(?:ĐÚNG|SAI|Đúng|Sai|TRUE|FALSE|True|False)[*_`~]*/gi,
    'true_false_prose_verdict',
    '*(đã ẩn nhận định Đúng/Sai của ý này)*',
  );

  replaceWithTag(
    /\|\s*[*_`~]*\s*(?:ý\s*)?[a-dA-D]\s*[\.\)]?\s*[*_`~]*\s*\|\s*[*_`~]*\s*(?:ĐÚNG|SAI|Đúng|Sai|TRUE|FALSE|True|False|Đ|S)\s*[*_`~]*\s*\|/gi,
    'true_false_table_row',
    '| [ý] | 🔒 Ẩn |',
  );

  // 4. Loại bỏ các dòng/câu chốt Đáp số / Kết quả cuối / Nghiệm cuối / Output cuối (tiếng Việt + tiếng Anh)
  replaceWithTag(
    /^[ \t]*(?:[-*•]\s*)?[*_`~]*(?:Đáp\s+số|Đáp\s+án|Kết\s+luận|Kết\s+quả(?:\s+cuối(?:\s+cùng)?)?|Nghiệm(?:\s+của\s+(?:phương\s+trình|bất\s+phương\s+trình|hệ|bài\s+toán))?|Final\s+(?:Answer|Result)|Output(?:\s+cuối(?:\s+cùng)?)?|Result|Kết\s+quả\s+in\s+ra)[*_`~]*\s*:[^\n]*$/gim,
    'explicit_result_line',
    `- **Bước kết luận:** ${REDACTED_FINAL_ANSWER_MARKER}`,
  );

  replaceWithTag(
    /(?:^|[.!?\n]\s*)[*_`~]*(?:Vậy|Do\s+đó|Từ\s+đó|Tóm\s+lại|Suy\s+ra\s+(?:đáp\s+số|kết\s+quả|nghiệm|giá\s+trị)|Therefore|Thus|Hence)\b[^.\n]{0,140}?(?:là|is|:|=|∈|\\in|≤|≥|<>|<|>|→|⇒)[^.\n]*\.?/gim,
    'concluding_value_sentence',
    `\n${REDACTED_FINAL_ANSWER_MARKER}`,
  );

  replaceWithTag(
    /\b(?:có\s+(?:các\s+|hai\s+|ba\s+)?nghiệm(?:\s+là)?|thu\s+được\s+nghiệm(?:\s+là)?|nghiệm\s+là|đáp\s+số\s+là|giá\s+trị\s+(?:lớn\s+nhất|nhỏ\s+nhất|cần\s+tìm)\s+(?:bằng|là)|kết\s+quả\s+(?:cuối\s+cùng\s+)?(?:bằng|là)|chương\s+trình\s+(?:sẽ\s+)?(?:in\s+ra|trả\s+về|xuất\s+ra)(?:\s+là)?|in\s+ra\s+màn\s+hình(?:\s+là)?|output\s+(?:là|is|=)|prints?\s+(?:out\s+)?|returns?\s+(?:value\s+)?)\s*:?\s*(?:\$[^$\n]{1,90}\$|`[^`\n]{1,60}`|[^\n.;!?]{1,90})/gi,
    'inline_final_result',
    REDACTED_FINAL_ANSWER_MARKER,
  );

  const hadSpoiler = reasons.length > 0;
  if (!hadSpoiler) {
    return { filteredMessage: canonicalOriginal, hadSpoiler: false, reasons: [] };
  }

  // Deduplicate repeated redaction markers and clean whitespace
  const markerEscaped = REDACTED_FINAL_ANSWER_MARKER.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  text = text
    .replace(new RegExp(`(?:${markerEscaped}[\\s\\n]*){2,}`, 'g'), `${REDACTED_FINAL_ANSWER_MARKER}\n`)
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // Check if stripping the spoiler left too little substantive step-by-step hint text
  const strippedWithoutMarkers = text
    .replace(new RegExp(markerEscaped, 'g'), '')
    .replace(/\*\(đã ẩn nhận định Đúng\/Sai của ý này\)\*/g, '')
    .replace(/[-*•]\s*\*\*Bước kết luận:\*\*/g, '')
    .replace(/\| \[ý\] \| 🔒 Ẩn \|/g, '')
    .replace(/[\s.:,\-()]/g, '');

  const hasBannerAlready = text.includes('Schoolify AI Filter (Chỉ gợi ý cách giải)');
  const appendBanner = (content: string) =>
    hasBannerAlready ? content : `${content}${SCHOOLIFY_AI_FILTER_BANNER}`;

  if (strippedWithoutMarkers.length < 40) {
    return {
      filteredMessage: appendBanner(FALLBACK_SOCRATIC_GUIDANCE),
      hadSpoiler: true,
      reasons,
    };
  }

  return {
    filteredMessage: appendBanner(text),
    hadSpoiler: true,
    reasons,
  };
}
