import Ban from "@/model/ban";

export const isBanned = async (phone?: string | null) => Boolean(phone && (await Ban.exists({ phone })));
