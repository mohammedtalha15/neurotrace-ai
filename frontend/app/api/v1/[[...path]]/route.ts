function unavailable() {
  return Response.json(
    { code: "workspace_unavailable", message: "The research workspace API is unavailable on this deployment." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

export {
  unavailable as GET, unavailable as HEAD, unavailable as POST,
  unavailable as PUT, unavailable as PATCH, unavailable as DELETE,
};
