import type {
  ResponseCookie,
  ResponseHeader,
} from "@/lib/store/w/response.store.types";

const cell = "px-3 py-1.5 align-top";

export function ResponseHeadersTable({
  headers,
}: {
  headers: ResponseHeader[];
}) {
  if (headers.length === 0) {
    return <Empty>No headers were returned.</Empty>;
  }
  return (
    <div className="overflow-hidden rounded-md border border-accent/30">
      <table className="w-full table-fixed text-xs">
        <thead className="bg-muted text-left text-muted-foreground">
          <tr>
            <th className={`${cell} w-1/3 font-medium`}>Header</th>
            <th className={`${cell} font-medium`}>Value</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-accent/30 font-mono">
          {headers.map((h, i) => (
            <tr key={`${h.key}-${i}`}>
              <td className={`${cell} break-words`}>{h.key}</td>
              <td className={`${cell} select-text break-all`}>{h.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const flag = (on: boolean) => (on ? "✓" : "");

export function ResponseCookiesTable({
  cookies,
  transport,
}: {
  cookies: ResponseCookie[];
  transport?: "extension" | "direct";
}) {
  if (cookies.length === 0) {
    return (
      <Empty>
        No cookies were set.
        {transport === "direct" && (
          <>
            {" "}
            Browsers hide <code className="font-mono">Set-Cookie</code> from
            direct requests, so cookies only show for requests sent through the
            extension.
          </>
        )}
      </Empty>
    );
  }
  return (
    <div className="overflow-auto rounded-md border border-accent/30">
      <table className="w-full text-xs">
        <thead className="bg-muted text-left text-muted-foreground">
          <tr>
            {[
              "Name",
              "Value",
              "Domain",
              "Path",
              "Expires",
              "HttpOnly",
              "Secure",
              "SameSite",
            ].map((h) => (
              <th className={`${cell} whitespace-nowrap font-medium`} key={h}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-accent/30 font-mono">
          {cookies.map((c, i) => (
            <tr key={`${c.name}-${i}`}>
              <td className={cell}>{c.name}</td>
              <td className={`${cell} max-w-64 break-all`}>{c.value}</td>
              <td className={cell}>{c.domain ?? ""}</td>
              <td className={cell}>{c.path ?? ""}</td>
              <td className={`${cell} whitespace-nowrap`}>
                {c.maxAge !== undefined
                  ? `in ${c.maxAge}s`
                  : c.expires
                    ? new Date(c.expires).toLocaleString()
                    : "Session"}
              </td>
              <td className={cell}>{flag(c.httpOnly)}</td>
              <td className={cell}>{flag(c.secure)}</td>
              <td className={cell}>{c.sameSite ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="py-10 text-center text-muted-foreground text-xs">
      {children}
    </p>
  );
}
