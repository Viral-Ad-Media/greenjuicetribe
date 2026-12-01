export function listPath(type: "post" | "page") {
  return type === "page" ? "/admin/pages/" : "/admin/posts/";
}

export function editPath(type: "post" | "page", id: number) {
  return `${listPath(type)}edit/${id}/`;
}
