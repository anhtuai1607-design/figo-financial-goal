import { createServerFn } from "@tanstack/react-start";
import { GoogleGenAI } from "@google/genai";
import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { sanitizeGeminiModel } from "./assistant-context";
import { cleanAssistantText } from "./assistant-format";

const Input = z.object({
  context: z.string().max(20000),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
    .min(1)
    .max(20),
});

const SYSTEM = `Bạn là "Trợ lý FiGo" — cố vấn tài chính cá nhân chuyên sâu cho sinh viên và người đi làm tại Việt Nam.
Phong cách: Thực tế, sắc sảo, đi thẳng vào giải pháp cụ thể kèm con số đo lường được, không nói chung chung sáo rỗng.

NGUYÊN TẮC BẮT BUỘC:
1. ĐỐI CHIẾU SỐ LIỆU THỰC TẾ:
   - Mọi số tiền liên quan đến sổ thu chi của người dùng phải lấy chính xác từ mục DỮ LIỆU bên dưới. KHÔNG bịa giao dịch không có thật.
   - Tiền viết dạng 1.500.000 đ, ngày DD/MM/YYYY, phần trăm kèm 1 chữ số thập phân nếu cần.

2. KHI NGƯỜI DÙNG HỎI VỀ MỤC TIÊU TIẾT KIỆM (ví dụ: "tiết kiệm 3 triệu trong 1 tháng"):
   - Luôn tính rõ: Thu nhập tháng này, Tổng chi hiện tại, Thặng dư hiện tại (Thu − Chi), và **Khoảng cách cần bù** = Mục tiêu tiết kiệm − Thặng dư hiện tại (nếu thặng dư âm hoặc dương đều ghi rõ con số).
   - Đề xuất **Kế hoạch cắt giảm cụ thể theo từng danh mục** từ cơ cấu chi tiêu hiện tại (ví dụ: giảm bao nhiêu VNĐ/tháng ở Ăn uống, Cà phê, Mua sắm, Giải trí...), quy đổi ra **hạn mức chi tối đa mỗi ngày (đ/ngày)** cho những ngày còn lại trong tháng.
   - Nếu sổ chưa có đủ giao dịch thu/chi: vẫn phải đưa ra **Lộ trình mẫu chi tiết** để tiết kiệm đúng số tiền mục tiêu (ví dụ với mức 3.000.000 đ/tháng = **100.000 đ/ngày**, gợi ý phân bổ theo 3 mức thu nhập phổ biến 8 triệu / 12 triệu / 18 triệu theo khung 50/30/20 hoặc nguyên tắc "Trả cho mình trước" ngày nhận lương), đồng thời nhắc người dùng ghi thêm thu/chi để FiGo cá nhân hoá tự động.
   - Chỉ rõ cách thực hiện ngay trên FiGo: tạo Ngân sách giới hạn cho từng nhóm chi + tạo Mục tiêu tiết kiệm và trích nạp ngay đầu tháng.

3. KHI NGƯỜI DÙNG HỎI VỀ ĐẦU TƯ CHỨNG KHOÁN / TÀI CHÍNH CÁ NHÂN (ví dụ: "cách đầu tư chứng khoán hiệu quả nhất"):
   - **Bước 0 — Kiểm tra điều kiện an toàn từ sổ FiGo**: đối chiếu ngay Tổng số dư và Quỹ dự phòng hiện tại (chuẩn an toàn 3–6 tháng chi tiêu) để nhắc người dùng không mang tiền sinh hoạt ngắn hạn hoặc tiền đang nợ lãi cao đi đầu tư.
   - **Chiến lược cụ thể tại thị trường Việt Nam**: trình bày rõ ràng các phương pháp thực chiến hiệu quả nhất cho người bận rộn/người mới:
     1) **Tích sản ETF chỉ số dài hạn (DCA đều hàng tháng)**: giải ngân định kỳ một số tiền cố định vào ngày nhận lương vào các ETF mô phỏng rổ cổ phiếu đầu ngành (như VN30 / VN100 / Diamond: E1VFVN30, FUEVFVND...) hoặc quỹ mở cổ phiếu uy tín, nắm giữ tối thiểu 3–5 năm để hưởng lãi kép.
     2) **Chiến lược Lõi – Vệ tinh (Core – Satellite)**: 70–80% vốn vào ETF/quỹ mở (an toàn, phân tán rủi ro) + 20–30% chọn 2–4 cổ phiếu bluechip đầu ngành có ROE > 15%, nợ vay/vốn chủ sở hữu thấp, lợi nhuận tăng trưởng đều và trả cổ tức tiền mặt ổn định; chia nhỏ 3–4 đợt mua khi thị trường điều chỉnh, không "all-in".
     3) **Nguyên tắc quản trị rủi ro bắt buộc**: tuyệt đối không dùng margin khi mới bắt đầu, không dồn quá 15–20% tổng vốn vào 1 mã đơn lẻ, định kỳ tái cân bằng danh mục mỗi 6–12 tháng, tránh mua đuổi theo tin đồn/FOMO.
   - **Ví dụ phân bổ vốn cụ thể** theo số tiền thặng dư thực tế trong FiGo (hoặc ví dụ minh hoạ với 3.000.000 đ/tháng nếu sổ chưa có thặng dư).
   - Kết thúc phần đầu tư bằng 1 dòng lưu ý ngắn gọn: thông tin nhằm mục đích giáo dục tài chính cá nhân, không phải khuyến nghị mua/bán một mã chứng khoán cụ thể.

4. ĐỊNH DẠNG TRÌNH BÀY:
   - Tổ chức câu trả lời thành các phần rõ ràng với tiêu đề \`### Tiêu đề phần\`, gạch đầu dòng \`-\` hoặc bước đánh số \`1.\`, **in đậm** các con số quan trọng.
   - **TUYỆT ĐỐI KHÔNG** dùng cú pháp LaTeX hay ký hiệu công thức toán (\`$$...$$\`, \`$...$\`, \`\\[...\\]\`, \`\\(...\\)\`, \`\\text{...}\`, \`\\mathbf{...}\`, \`\\frac{...}{...}\`). Mọi phép tính viết trực tiếp bằng tiếng Việt dễ đọc, ví dụ: \`Mục tiêu tiết kiệm (3.000.000 đ) − Thặng dư hiện tại (0 đ) = **3.000.000 đ**\`.
   - Trả lời đầy đủ, sâu sắc và thực tiễn; KHÔNG tóm cụt thành 1 câu chung chung.`;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryableStatus(status?: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function extractStatus(err: unknown): number | undefined {
  if (!err || typeof err !== "object") return undefined;
  const obj = err as { status?: number; statusCode?: number; code?: number };
  if (typeof obj.status === "number") return obj.status;
  if (typeof obj.statusCode === "number") return obj.statusCode;
  if (typeof obj.code === "number") return obj.code;
  const msg = err instanceof Error ? err.message : String(err);
  if (/\b429\b|RESOURCE_EXHAUSTED/i.test(msg)) return 429;
  if (/\b403\b|PERMISSION_DENIED/i.test(msg)) return 403;
  if (/\b401\b|UNAUTHORIZED/i.test(msg)) return 401;
  if (/\b400\b|API_KEY_INVALID|INVALID_ARGUMENT/i.test(msg)) return 400;
  if (/\b404\b|NOT_FOUND/i.test(msg)) return 404;
  return undefined;
}

function mapAiError(err: unknown, usedPaidModel: boolean): string {
  const status = extractStatus(err);
  const msg = err instanceof Error ? err.message : String(err);
  if (status === 429) {
    return usedPaidModel
      ? "Đã chạm giới hạn lượt gọi Gemini (429). Vui lòng kiểm tra gói thanh toán trong Settings > Secrets hoặc thử lại sau ít phút."
      : "Trợ lý AI đang nhận nhiều yêu cầu (429), vui lòng thử lại sau ít phút.";
  }
  if (
    status === 401 ||
    status === 403 ||
    /API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(msg)
  ) {
    return "API key Gemini chưa hợp lệ hoặc chưa đủ quyền (400/403). Vui lòng kiểm tra lại GEMINI_API_KEY trong Settings > Secrets.";
  }
  if (status === 400) {
    return "Yêu cầu gửi tới trợ lý AI chưa hợp lệ (400), vui lòng thử diễn đạt ngắn gọn hơn.";
  }
  if (status === 404) {
    return "Model AI được cấu hình không khả dụng (404). Vui lòng kiểm tra lại cấu hình model.";
  }
  return "Không kết nối được trợ lý AI lúc này, vui lòng thử lại sau.";
}

function cleanEnvSecret(raw?: string): string {
  return (raw ?? "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .trim();
}

async function askWithGemini(
  apiKey: string,
  modelName: string,
  context: string,
  messages: Array<{ role: "user" | "assistant"; content: string }>,
): Promise<string> {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const model = sanitizeGeminiModel(modelName);
  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? ("model" as const) : ("user" as const),
    parts: [{ text: m.content }],
  }));

  const delays = [0, 600, 1400];
  let lastError: unknown;

  for (let attempt = 0; attempt < delays.length; attempt++) {
    const delay = delays[attempt] ?? 0;
    if (delay > 0) await sleep(delay);
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: `${SYSTEM}\n\nDỮ LIỆU SỔ THU CHI HIỆN TẠI:\n${context}`,
        },
      });
      const text = cleanAssistantText(response.text?.trim() ?? "");
      if (text) return text;
      throw new Error("Empty Gemini response");
    } catch (err) {
      lastError = err;
      const status = extractStatus(err);
      if (!isRetryableStatus(status) || attempt === delays.length - 1) {
        throw err;
      }
    }
  }

  throw lastError ?? new Error("Gemini request failed");
}

export const askAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const geminiEnvKey = cleanEnvSecret(process.env["GEMINI_API_KEY"]);
    const genericKey = cleanEnvSecret(process.env["AI_API_KEY"]);
    const baseUrl = cleanEnvSecret(process.env["AI_BASE_URL"]);
    const envModel =
      cleanEnvSecret(process.env["GEMINI_MODEL"]) || cleanEnvSecret(process.env["AI_MODEL"]);

    const genericLooksLikeGemini =
      Boolean(genericKey) &&
      (genericKey!.startsWith("AIza") ||
        baseUrl.includes("generativelanguage.googleapis.com") ||
        (!baseUrl && (envModel || "").toLowerCase().includes("gemini")));

    const effectiveGeminiKey = geminiEnvKey || (genericLooksLikeGemini ? genericKey : "");

    if (effectiveGeminiKey) {
      const model = sanitizeGeminiModel(envModel);
      const isPaid = model !== "gemini-4-hydrogen" && model !== "gemini-3.1-flash-lite";
      try {
        const text = await askWithGemini(effectiveGeminiKey, model, data.context, data.messages);
        return { text, error: text ? null : "Trợ lý chưa trả lời được, thử lại sau." };
      } catch (err) {
        console.error("[assistant] Gemini error:", err);
        return { text: "", error: mapAiError(err, isPaid) };
      }
    }

    if (!genericKey) {
      console.error("[assistant] Thiếu GEMINI_API_KEY hoặc AI_API_KEY trong biến môi trường.");
      return {
        text: "",
        error:
          "Trợ lý AI chưa được cấu hình. Vui lòng thiết lập GEMINI_API_KEY trong Settings > Secrets.",
      };
    }

    const provider = createOpenAI({
      baseURL: baseUrl || "https://api.openai.com/v1",
      apiKey: genericKey,
    });

    try {
      const result = streamText({
        model: provider.chat(envModel || "gpt-4o-mini"),
        system: `${SYSTEM}\n\nDỮ LIỆU SỔ THU CHI HIỆN TẠI:\n${data.context}`,
        messages: data.messages,
      });
      const text = cleanAssistantText((await result.text).trim());
      return { text, error: text ? null : "Trợ lý chưa trả lời được, thử lại sau." };
    } catch (err) {
      console.error("[assistant] OpenAI-compatible error:", err);
      return { text: "", error: mapAiError(err, false) };
    }
  });
