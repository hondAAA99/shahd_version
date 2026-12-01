export function isDevelopmentAdminEntryEnabled(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.NEXT_PUBLIC_DEV_ADMIN_ENTRY === "true"
  );
}
