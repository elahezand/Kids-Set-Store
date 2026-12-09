import Link from "next/link";
import CommentForm from "@/components/template/main/product/comments/commentForm";
import CommentsList from "@/components/template/main/product/comments/commentsList";
import * as commentService from "@/services/server/public/comment";
import { ROUTES } from "@/utils/constants";
import { toPlain } from "@/utils/format";
import type { Paginated, ProductComment } from "@/types";

const PAGE_SIZE = 5;

interface CommentsProps {
  productId: string;
  total?: number;
  isLoggedIn?: boolean;
}

const Comments = async ({ productId, total = 0, isLoggedIn = false }: CommentsProps) => {
  const result = await commentService.getByProduct(productId, { limit: PAGE_SIZE });

  const initialPage: Paginated<ProductComment> = {
    success: true,
    data: result.success ? toPlain(result.data as ProductComment[]) : [],
    pagination: {
      limit: PAGE_SIZE,
      nextCursor: result.pagination?.nextCursor ?? null,
      hasMore: Boolean(result.pagination?.hasMore),
    },
  };

  return (
    <div>
      <h2 className="section-title mb-6">Reviews ({total})</h2>

      <div className="flex flex-col gap-10 md:flex-row">
        <div className="w-full md:w-1/2">
          {initialPage.data.length ? (
            <CommentsList productId={productId} initialPage={initialPage} limit={PAGE_SIZE} />
          ) : (
            <p className="text-gray-600 dark:text-gray-400">No reviews yet. Be the first to review this product.</p>
          )}
        </div>

        <div className="w-full md:w-1/2">
          {isLoggedIn ? (
            <CommentForm productId={productId} />
          ) : (
            <div className="card card-body text-center">
              <p className="mb-4 text-text dark:text-gray-100">Log in to write a review.</p>
              <Link href={ROUTES.login} className="btn btn-primary mx-auto w-max">
                Log in / Sign up
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Comments;
