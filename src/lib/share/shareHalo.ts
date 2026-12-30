/**
 * One fixed invite. It takes no session data, so nothing private can leak,
 * and the link lives only inside the text so it is never sent twice.
 */
export const HALO_SHARE_URL = "https://www.halo-speak.com/";
export const HALO_SHARE_MESSAGE = `I've been using Halo to build my confidence through guided practice. Give it a try! ${HALO_SHARE_URL}`;

type ShareTarget = {
  share?: (data: { text: string }) => Promise<void>;
  clipboard?: { writeText?: (text: string) => Promise<void> };
};

export async function shareHalo(target: ShareTarget): Promise<"native" | "clipboard" | "cancelled" | "error"> {
  if (typeof target.share === "function") {
    try {
      await target.share({ text: HALO_SHARE_MESSAGE });
      return "native";
    } catch (error) {
      const name = (error as { name?: string } | null)?.name;
      if (name === "AbortError") return "cancelled";
      if (name === "InvalidStateError") return "cancelled";
      // The share sheet couldn't open, so copy instead.
    }
  }
  try {
    if (typeof target.clipboard?.writeText !== "function") return "error";
    await target.clipboard.writeText(HALO_SHARE_MESSAGE);
    return "clipboard";
  } catch {
    return "error";
  }
}
