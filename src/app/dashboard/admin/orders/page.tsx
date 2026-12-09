import Link from "next/link";
import { LuWrench } from "react-icons/lu";
import PageHeader from "@/components/modules/panel/pageHeader";
import OrdersTable from "@/components/template/p-admin/orders/ordersTable";
import * as orderService from "@/services/server/admin/order";
import { adminListParams, filtersKey, readAdminFilters } from "@/utils/adminFilters";
import { toInitialPage } from "@/utils/initialPage";
import { requireAdmin } from "@/utils/auth/panelUser";
import { ROUTES } from "@/utils/constants";
import { ADMIN_ORDER_TABS, tabValues } from "@/utils/panelView";
import type { Metadata } from "next";
import type { AdminOrder, PageProps, Pagination } from "@/types";

export const metadata: Metadata = { title: "Orders" };

const LIMIT = 15;

export default async function AdminOrdersPage({ searchParams }: PageProps) {
  await requireAdmin();
  const filters = readAdminFilters(await searchParams, tabValues(ADMIN_ORDER_TABS));
  const params = adminListParams.orders(LIMIT, filters);

  const result = (await orderService.getAllOrders(params)) as { data: AdminOrder[]; pagination: Pagination };

  return (
    <>
      <PageHeader
        title="Orders"
        description="Follow every order from payment to delivery."
        actions={
          <Link href={ROUTES.admin.stuckOrders} className="btn btn-secondary btn-sm">
            <LuWrench className="size-4" /> Order checks
          </Link>
        }
      />
      <OrdersTable
        key={filtersKey(filters)}
        filters={filters}
        params={params}
        initialPage={toInitialPage(result, LIMIT)}
        limit={LIMIT}
      />
    </>
  );
}
