"use client";

import { MaintenanceCashierDashboard } from "./maintenance-cashier-dashboard";

export function MaintenanceManagement() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <MaintenanceCashierDashboard adminMode />
    </div>
  );
}
