export async function special({
  page,
  seek,
  set,
  check,
  pcm,
  state,
  shot,
  spec,
}) {
  const a = await pcm(),
    start = await shot();
  for (let i = 1; i < 4; i++) {
    await seek(i * 108 - 1);
    const before = await state();
    await seek(i * 108);
    const after = await state();
    check(
      "S1 镜头边界 " + i,
      before.cut === i - 1 &&
        after.cut === i &&
        before.value === spec.lenses[i - 1] &&
        after.value === spec.lenses[i],
    );
  }
  for(const f of [66,146,227,322,402]){
    await seek(f-1)
    const a=await state()
    await seek(f)
    const b=await state()
    check("S5 同机位连贯 F"+f, a.cut===b.cut && (a.cut===1 ? a.trainHead===null&&b.trainHead===null : b.trainHead>a.trainHead && b.trainHead-a.trainHead<.02))
  }
  const q = await page.locator("#panorama").boundingBox();
  await page.keyboard.press("Escape");
  await page.mouse.click(
    q.x + q.width / 2 - (52 * q.height) / 720,
    q.y + q.height / 2 + (305 * q.height) / 720,
  );
  check("S2 切镜点击", (await state()).frame === 108);
  await set(20);
  const wide = await shot();
  await set(80);
  check("S3 变焦不动音轨", wide !== (await shot()) && a.equals(await pcm()));
  await seek(67);
  check(
    "S4 独立焦距",
    (await state()).lenses[1] === 80 && start === (await shot()),
  );
}
