// template duoc tao lai khi chuyen trang nen hieu ung mo dan chay lai
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-fade">{children}</div>;
}
