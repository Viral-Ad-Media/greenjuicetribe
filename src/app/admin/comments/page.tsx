import type { Metadata } from "next";

export const metadata: Metadata = { title: "Comments" };

export default function CommentsPage() {
  return (
    <>
      <div className="wa-head"><h1 className="wa-h1">Comments</h1></div>
      <ul className="wa-subsubsub">
        <li><span className="is-current" style={{ color: "#000", fontWeight: 600 }}>All <span className="count">(0)</span></span></li>
        <li>Pending <span className="count">(0)</span></li>
        <li>Approved <span className="count">(0)</span></li>
        <li>Spam <span className="count">(0)</span></li>
        <li>Trash <span className="count">(0)</span></li>
      </ul>
      <div className="wa-tablenav" />
      <table className="wa-table">
        <thead>
          <tr>
            <th scope="col" className="col-date">Author</th>
            <th scope="col">Comment</th>
            <th scope="col" className="col-date">In response to</th>
            <th scope="col" className="col-date">Submitted on</th>
          </tr>
        </thead>
        <tbody>
          <tr className="no-items"><td colSpan={4}>No comments found. Comments are turned off on the rebuilt site, so readers can&apos;t leave new ones.</td></tr>
        </tbody>
      </table>
    </>
  );
}
