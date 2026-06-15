import { Router, Request, Response } from "express";
import { z } from "zod";
import { Resend } from "resend";

const router = Router();

const contactSchema = z.object({
  name: z
    .string({ required_error: "이름을 입력해주세요." })
    .min(1, "이름을 입력해주세요."),
  phone: z
    .string()
    .regex(
      /^0\d{1,2}-\d{3,4}-\d{4}$/,
      "올바른 전화번호 형식을 입력해주세요. (예: 010-1234-5678)"
    ),
  agreePrivacy: z.literal(true, {
    errorMap: () => ({ message: "개인정보 처리방침에 동의해주세요." }),
  }),
});

router.post("/", async (req: Request, res: Response) => {
  try {
    const parsed = contactSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message ?? "입력값이 올바르지 않습니다.",
      });
      return;
    }

    const { name, phone } = parsed.data;
    const appliedAt = new Date().toLocaleString("ko-KR", {
      timeZone: "Asia/Seoul",
    });

    const resendApiKey = process.env.RESEND_API_KEY;
    const adminEmail = process.env.ADMIN_EMAIL;

    if (!resendApiKey || !adminEmail) {
      console.error("RESEND_API_KEY 또는 ADMIN_EMAIL 환경변수가 설정되지 않았습니다.");
      res.status(500).json({
        success: false,
        message: "서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
      });
      return;
    }

    const resend = new Resend(resendApiKey);

    const { error } = await resend.emails.send({
      from: "onboarding@resend.dev",
      to: adminEmail,
      subject: `[둔산8지점] 새 상담 신청 - ${name}`,
      html: `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
  <meta charset="UTF-8">
</head>
<body>
  <h2>새 상담 신청이 접수되었습니다</h2>
  <table style="border-collapse:collapse;width:100%;max-width:480px;">
    <tr>
      <td style="padding:8px 12px;border:1px solid #ddd;background:#f5f5f5;font-weight:bold;">이름</td>
      <td style="padding:8px 12px;border:1px solid #ddd;">${name}</td>
    </tr>
    <tr>
      <td style="padding:8px 12px;border:1px solid #ddd;background:#f5f5f5;font-weight:bold;">연락처</td>
      <td style="padding:8px 12px;border:1px solid #ddd;">${phone}</td>
    </tr>
    <tr>
      <td style="padding:8px 12px;border:1px solid #ddd;background:#f5f5f5;font-weight:bold;">개인정보 동의</td>
      <td style="padding:8px 12px;border:1px solid #ddd;">동의</td>
    </tr>
    <tr>
      <td style="padding:8px 12px;border:1px solid #ddd;background:#f5f5f5;font-weight:bold;">신청 시간</td>
      <td style="padding:8px 12px;border:1px solid #ddd;">${appliedAt}</td>
    </tr>
  </table>
</body>
</html>`,
    });

    if (error) {
      console.error("이메일 발송 실패:", error);
      res.status(500).json({
        success: false,
        message: "서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "상담 신청이 성공적으로 접수되었습니다.",
    });
  } catch (err) {
    console.error("Contact route unhandled error:", err);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: "서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
      });
    }
  }
});

export default router;
