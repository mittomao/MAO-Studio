/**
 * Converts a single natural-language prompt into a structured 6-beat stick-figure video script.
 */
export function buildScriptFromPrompt(rawPrompt) {
  const prompt = String(rawPrompt || "").trim();
  const lower = prompt.toLowerCase();

  // Detect tone & music
  let bgm = "editorial_pulse";
  if (/cảm xúc|tuổi|buồn|kỷ niệm|cha|mẹ|gia đình|hẹn|mơ|heartwarming|younger/.test(lower)) {
    bgm = "minimal_pad";
  } else if (/trái đất|vũ trụ|khoa học|chiến tranh|bí ẩn|lịch sử|nếu|what if/.test(lower)) {
    bgm = "docu_drone";
  } else if (/ai|code|lập trình|công nghệ|terminal|tech/.test(lower)) {
    bgm = "cyber_grid";
  }

  // Extract clean title
  const title = prompt.length > 64 ? prompt.slice(0, 61) + "..." : prompt;

  // Smart topic-aware 6-beat templates
  if (/điện thoại|tiktok|lướt|mạng xã hội|ngủ muộn/.test(lower)) {
    return {
      title,
      bgm: "editorial_pulse",
      scenes: [
        { heading: "XIN NGHỈ VIỆC!", text: "Xin chào, tôi là chiếc điện thoại của bạn. Và tôi chính thức xin nghỉ việc!", mood: "angry", palette: "slate" },
        { heading: "2 GIỜ SÁNG RỒI!", text: "11 giờ đêm bạn bảo chỉ lướt 5 phút, mà 2 giờ sáng vẫn xem rửa thảm!", mood: "shock", palette: "dark" },
        { heading: "PIN 1% QUÁ NHIỆT", text: "Pin tụt xuống 1 phần trăm, lưng nóng như chảo rán mà bạn vẫn không tha!", mood: "shock", palette: "crimson" },
        { heading: "QUẸT 3 KI-LÔ-MÉT", text: "Ngón tay cái của bạn đã quẹt gần 3 ki-lô-mét hôm nay rồi đấy!", mood: "angry", palette: "slate" },
        { heading: "45 PHÚT TRONG TOILET", text: "Thậm chí đi vệ sinh bạn cũng bắt tôi đi cùng 45 phút!", mood: "sad", palette: "sunset" },
        { heading: "XEM HẾT RỒI NGỦ!", text: "Làm ơn đặt tôi xuống và đi ngủ đi. À khoan, xem hết clip này đã nhé!", mood: "happy", palette: "dark" },
      ],
    };
  }

  if (/bận rộn|công ty|văn phòng|sếp|đi làm|tăng ca/.test(lower)) {
    return {
      title,
      bgm: "editorial_pulse",
      scenes: [
        { heading: "GIẢ VỜ BẬN RỘN?", text: "Làm sao để trông như đang làm việc cật lực khi thực ra bạn chẳng làm gì?", mood: "flat", palette: "slate" },
        { heading: "CHIÊU 1: GÕ THẬT MẠNH", text: "Gõ bàn phím thật mạnh và nhíu mày thật sâu, dù màn hình chỉ toàn chữ A!", mood: "angry", palette: "sunset" },
        { heading: "CHIÊU 2: CẦM XẤP GIẤY", text: "Cầm một xấp giấy trắng và đi thật nhanh, không ai dám hỏi bạn đi đâu.", mood: "flat", palette: "slate" },
        { heading: "CHIÊU 3: MỞ 47 TAB", text: "Mở sẵn 47 tab báo cáo, khi sếp đi ngang chỉ cần gật đầu đầy suy tư.", mood: "happy", palette: "dark" },
        { heading: "CẨN THẬN SẾP HỎI!", text: "Nhưng nhớ cẩn thận, đừng để sếp hỏi: Tiến độ dự án tới đâu rồi?", mood: "shock", palette: "crimson" },
        { heading: "CHỜ BÊN KIA PHẢN HỒI!", text: "Câu trả lời bất bại luôn là: Em đang đợi bên kia phản hồi ạ!", mood: "happy", palette: "dark" },
      ],
    };
  }

  if (/trái đất|dừng quay|vũ trụ|sao hỏa|mặt trăng/.test(lower)) {
    return {
      title,
      bgm: "docu_drone",
      scenes: [
        { heading: "BẠN ĐANG NGỒI YÊN?", text: "Sai rồi! Bạn đang bay ngang với tốc độ 1.670 ki-lô-mét một giờ.", mood: "shock", palette: "dark" },
        { heading: "THẮNG GẤP 1 GIÂY!", text: "Tưởng tượng Trái Đất đột ngột thắng gấp chỉ trong đúng 1 giây.", mood: "angry", palette: "crimson" },
        { heading: "QUÁN TÍNH SIÊU NHÂN", text: "Mặt đất dừng lại, nhưng bạn và ly cà phê bay xuyên qua 3 bức tường!", mood: "shock", palette: "slate" },
        { heading: "SIÊU SÓNG THẦN", text: "Toàn bộ đại dương dồn thành siêu sóng thần, gió thổi bay cả thành phố.", mood: "angry", palette: "dark" },
        { heading: "LÒ NƯỚNG KHỔNG LỒ", text: "Ma sát biến bầu khí quyển thành một chiếc lò nướng khổng lồ.", mood: "shock", palette: "crimson" },
        { heading: "KHÔNG CÒN THỨ HAI!", text: "Nhưng tin tốt là: Bạn sẽ không bao giờ phải đi làm thứ Hai nữa!", mood: "happy", palette: "slate" },
      ],
    };
  }

  if (bgm === "minimal_pad") {
    return {
      title,
      bgm,
      scenes: [
        { heading: "MỘT KHOẢNH KHẮC LẶNG", text: `Hãy tưởng tượng về câu chuyện: ${prompt}.`, mood: "sad", palette: "sunset" },
        { heading: "KÝ ỨC QUAY VỀ", text: "Những hình ảnh cũ ùa về, nhắc ta nhớ lại những điều tưởng chừng đã quên.", mood: "flat", palette: "dark" },
        { heading: "CÂU HỎI TỪ QUÁ KHỨ", text: "Chúng ta đã từng mơ ước rất nhiều, và cũng đã đi một quãng đường thật dài.", mood: "sad", palette: "sunset" },
        { heading: "NHỮNG CƠN MƯA LỚN", text: "Đường đi có lúc mỏi mệt, nhưng mọi vết xước đều dạy ta trưởng thành.", mood: "flat", palette: "dark" },
        { heading: "CẢM ƠN VÌ ĐÃ CỐ GẮNG", text: "Cảm ơn bản thân vì những năm tháng đó đã không bao giờ bỏ cuộc.", mood: "happy", palette: "sunset" },
        { heading: "SỐNG THẬT DỊU DÀNG", text: "Hôm nay, hãy mỉm cười và đối xử thật dịu dàng với chính mình nhé.", mood: "happy", palette: "dark" },
      ],
    };
  }

  // Generic 6-beat explainer script built directly from the user's prompt
  const cleanTopic = prompt.replace(/^(tạo|làm|viết|dựng)\s+(1\s+)?(clip|video|phim)\s*(người que|ngắn|về)?\s*/i, "").trim() || prompt;
  return {
    title,
    bgm,
    scenes: [
      { heading: "BẠN CÓ BIẾT?", text: `Hôm nay hãy cùng khám phá nhanh chủ đề: ${cleanTopic}.`, mood: "happy", palette: "slate" },
      { heading: "SỰ THẬT BẤT NGỜ", text: "Phần lớn mọi người thường nghĩ mọi thứ rất đơn giản, nhưng thực tế lại hoàn toàn khác.", mood: "shock", palette: "dark" },
      { heading: "ĐIỂM MẤU CHỐT", text: `Khi nhắc tới ${cleanTopic}, yếu tố quyết định nằm ở cách chúng ta nhìn nhận vấn đề.`, mood: "flat", palette: "sunset" },
      { heading: "ĐIỀU ÍT AI NÓI", text: "Đằng sau những câu chuyện quen thuộc luôn có một góc khuất thú vị ít ai để ý.", mood: "angry", palette: "crimson" },
      { heading: "GÓC NHÌN MỚI", text: "Chỉ cần thay đổi một thói quen nhỏ, kết quả nhận lại sẽ khác biệt hoàn toàn.", mood: "happy", palette: "slate" },
      { heading: "BÀI HỌC RÚT RA", text: `Đó chính là điều thú vị nhất về ${cleanTopic}. Đừng quên lưu lại nhé!`, mood: "happy", palette: "dark" },
    ],
  };
}
