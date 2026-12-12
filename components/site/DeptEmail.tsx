/** One-line "Questions about X? Email …" pointer to a department inbox. */
export default function DeptEmail({
  topic,
  email,
  style,
}: {
  topic: string;
  email: string;
  style?: React.CSSProperties;
}) {
  if (!email) return null;
  return (
    <p className="dept-email" style={style}>
      Questions about {topic}? Email <a href={`mailto:${email}`}>{email}</a>
    </p>
  );
}
