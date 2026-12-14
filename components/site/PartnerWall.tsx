import Image from "next/image";
import type { Partner } from "@/lib/types";

export default function PartnerWall({
  partners,
  bare = false,
}: {
  partners: Partner[];
  bare?: boolean;
}) {
  if (partners.length === 0) return null;
  return (
    <div className={`partner-wall${bare ? " partner-wall--bare" : ""}`}>
      {partners.map((p) => {
        const inner = p.logoUrl ? (
          <Image
            src={p.logoUrl}
            alt={p.name}
            width={140}
            height={60}
            sizes="140px"
            style={{ objectFit: "contain", width: "auto", height: 40 }}
          />
        ) : (
          // No logo uploaded yet: show the name as a wordmark in the same-sized box.
          <span className="partner-name">{p.name}</span>
        );
        return p.url ? (
          <a
            key={p.name}
            href={p.url}
            target="_blank"
            rel="noopener noreferrer"
            title={p.name}
          >
            {inner}
          </a>
        ) : (
          <div key={p.name} title={p.name}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}
