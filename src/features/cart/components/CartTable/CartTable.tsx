import { Table } from "@/shared/components/Table/Table";
import type { CartItem } from "@/features/cart/types";
import { columns } from "./columns";

/** The cart's products, with their quantities and prices excluding VAT. */
export const CartTable = ({ items }: { items: CartItem[] }) => (
  <Table aria-label="Cart" minWidth={700} rowCount={items.length}>
    <Table.Header columns={columns} />
    <Table.Body data={items} columns={columns} />
  </Table>
);
