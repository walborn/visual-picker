export const fetchSvg = async (svgUrl: string): Promise<string | undefined> => {
  try {
    const resp = await fetch(svgUrl);

    if (!resp.ok) {
      console.error(`[fetchSvg: Статус ${resp.status}]: ${await resp.text()}`);

      return;
    }

    return await resp.text();
  } catch (err) {
    console.error('[fetchSvg: Не удалось загрузить SVG]:', err);
  }
};
