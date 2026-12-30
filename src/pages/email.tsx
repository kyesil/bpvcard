/** E-posta adresi. Sığmazsa önce @ işaretinden bölünür, alan adı bütün kalır. */
export function Email({ children }: { children: string }) {
  const at = children.lastIndexOf('@')
  return at < 1 ? children : <>{children.slice(0, at)}<wbr /><span className="inline-block max-w-full wrap-anywhere">{children.slice(at)}</span></>
}
