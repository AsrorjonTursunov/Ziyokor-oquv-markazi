/** LIMIT / OFFSET for a validated { page, pageSize }. */
export const pageWindow = ({ page, pageSize }) => ({ limit: pageSize, offset: (page - 1) * pageSize })

/** The shape every paginated list endpoint returns. */
export const pageResult = (items, total, { page, pageSize }) => ({ items, total, page, pageSize })
