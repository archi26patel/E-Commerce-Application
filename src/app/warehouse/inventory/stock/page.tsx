import { redirect } from 'next/navigation';

export default function WarehouseStockRedirect() {
  redirect('/warehouse/inventory');
}
