import express from "express";
import path from "path";
import multer from "multer";
import mammoth from "mammoth";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";
import fs from "fs";

const upload = multer({ dest: 'uploads/' });

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  app.post("/api/generate-plan", upload.array("files"), async (req, res) => {
    try {
      const {
        lessonName,
        subject,
        grade,
        periods,
        objectives,
        content,
        integrateDigital,
        integrateDigitalContent,
        integrateAI,
        integrateAIContent,
        integrateDefense,
      } = req.body;

      const files = req.files as Express.Multer.File[];
      const parts: any[] = [];

      let fileText = "";

      if (files && files.length > 0) {
        for (const file of files) {
          try {
            const fileBuffer = await fs.promises.readFile(file.path);
            if (
              file.mimetype ===
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            ) {
              // Parse DOCX using mammoth
              const result = await mammoth.extractRawText({ buffer: fileBuffer });
              fileText += `\n[Nội dung từ file ${file.originalname}]:\n${result.value}\n`;
            } else if (file.mimetype === "application/pdf") {
               // Pass PDF to Gemini directly via inlineData
               parts.push({
                 inlineData: {
                   mimeType: file.mimetype,
                   data: fileBuffer.toString("base64"),
                 },
               });
            } else if (file.mimetype.startsWith("image/")) {
               parts.push({
                 inlineData: {
                   mimeType: file.mimetype,
                   data: fileBuffer.toString("base64"),
                 },
               });
            }
          } finally {
            // Clean up the uploaded file from disk
            try {
              await fs.promises.unlink(file.path);
            } catch(e) {
              console.error("Failed to delete temp file:", file.path);
            }
          }
        }
      }

      const prompt = `Bạn là một chuyên gia giáo dục và sư phạm tại Việt Nam.
Hãy thiết kế Kế hoạch bài dạy (Giáo án) theo đúng cấu trúc Phụ lục 4, Công văn 5512/BGDĐT-GDTrH.

Thông tin bài dạy:
- Tên bài dạy: ${lessonName}
- Môn học: ${subject}
- Lớp: ${grade}
- Thời lượng: ${periods} tiết
- Mục tiêu cần đạt: ${objectives || 'Không có yêu cầu cụ thể, hãy tự đề xuất dựa trên bài học'}

Yêu cầu tích hợp nâng cao:
- Tích hợp năng lực số (CV 3456/BGDĐT): ${integrateDigital === 'true' ? `CÓ${integrateDigitalContent ? ` (Chi tiết: ${integrateDigitalContent})` : ''}` : 'KHÔNG'}
- Tích hợp năng lực AI (CV 3439/BGDĐT): ${integrateAI === 'true' ? `CÓ${integrateAIContent ? ` (Chi tiết: ${integrateAIContent})` : ''}` : 'KHÔNG'}
- Tích hợp Giáo dục Quốc phòng & An ninh: ${integrateDefense === 'true' ? 'CÓ' : 'KHÔNG'}

Nội dung tham khảo từ người dùng (nếu có):
${content || ""}
${fileText}

Vui lòng tuân thủ CHÍNH XÁC cấu trúc và định dạng (bold, italic) mẫu sau đây khi xuất kết quả (không in ra các phần chữ [trong ngoặc vuông], thay bằng nội dung tương ứng). Đặc biệt lưu ý PHẢI CÓ DÒNG TRỐNG (empty line) giữa các mục (như Môn học, 1. Về kiến thức, 2.1. Năng lực chung, a) Mục tiêu,...) để Markdown có thể xuống dòng chính xác:

**BÀI DẠY: [TÊN BÀI DẠY (VIẾT HOA)]**

**Môn học:** ${subject}; **Lớp:** ${grade}

**Thời gian thực hiện:** ${periods} tiết

**I. MỤC TIÊU**

**1. Về kiến thức:**

- ...

**2. Về năng lực:**

*2.1. Năng lực chung:*

- ...

*2.2. Năng lực đặc thù:*

- ...

*[Tạo thêm các mục 2.3, 2.4 cho Năng lực số, Năng lực AI nếu có yêu cầu tích hợp]*

**3. Về phẩm chất [và Tích hợp GDQP&AN nếu có]:**

- ...

**II. THIẾT BỊ DẠY HỌC VÀ HỌC LIỆU**

**1. Thiết bị:**

- ...

**2. Học liệu:**

- ...

**III. TIẾN TRÌNH DẠY HỌC**

**1. Hoạt động 1: Khởi động (... phút)**

*a) Mục tiêu:*
...

*b) Nội dung:*
...

*c) Sản phẩm:*
...

*d) Tổ chức thực hiện:* 

- Giao nhiệm vụ: ...
- Thực hiện: ...
- Báo cáo: ...
- Kết luận: ...

**2. Hoạt động 2: Hình thành kiến thức mới / Khám phá (... phút)**

*a) Mục tiêu:*
...

*b) Nội dung:*
...

*c) Sản phẩm:*
...

*d) Tổ chức thực hiện:* 

- Giao nhiệm vụ: ...
- Thực hiện: ...
- Báo cáo: ...
- Kết luận: ...

*(Tương tự cho các hoạt động Luyện tập, Vận dụng)*

Lưu ý quan trọng: 
1. KHÔNG viết các đoạn giới thiệu chung chung, đi thẳng vào nội dung kế hoạch bài dạy.
2. Cấu trúc tổ chức thực hiện 4 bước (Giao nhiệm vụ, Thực hiện, Báo cáo, Kết luận) phải được in đậm hoặc gạch đầu dòng rõ ràng.
3. KHÔNG sử dụng ký hiệu toán học LaTeX (như $\\rightarrow$). Thay vào đó, hãy dùng mũi tên bình thường (->) hoặc ký tự Unicode (→). Sử dụng cú pháp bảng Markdown chuẩn nếu cần kẻ bảng.
4. LUÔN LUÔN tạo dòng trống (Enter 2 lần) trước và sau mỗi mục tiêu đề (Ví dụ: trước và sau **Môn học:**, **1. Về kiến thức:**, *a) Mục tiêu:*, *b) Nội dung:*,...) để đảm bảo văn bản được xuống dòng đúng chuẩn Markdown.`;

      parts.unshift({ text: prompt });

      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: { parts },
        config: {
          systemInstruction: "Bạn là một giáo viên Việt Nam mẫu mực, am hiểu sâu sắc về chương trình GDPT 2018 và các công văn hướng dẫn của Bộ GD&ĐT.",
        }
      });

      res.json({ result: response.text });
    } catch (error: any) {
      console.error("Error generating plan:", error);
      res.status(500).json({ error: error.message || "Something went wrong" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
