import connectToDB from "@/configs/db";
import * as articleService from "@/services/server/public/article";
import { handleRouteError, respond } from "@/utils/apiResponse";

export async function GET(request: Request) {
  try {
    await connectToDB();

    const { searchParams } = new URL(request.url);
    const query = Object.fromEntries(searchParams.entries());

    const result = await articleService.getPublicArticles(query);

    return respond({
      success: true,
      ...result,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
