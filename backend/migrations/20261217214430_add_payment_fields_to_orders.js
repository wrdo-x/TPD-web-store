exports.up = async (knex) => {
  await knex.schema.alterTable("orders", (t) => {
    t.string("order_number", 64).unique();
    t.string("payment_method", 32).defaultTo("card_online");
    t.timestamp("updated_at").defaultTo(knex.fn.now());
  });
  // заполнить order_number для существующих
  const rows = await knex("orders").select("id");
  for (const r of rows) {
    await knex("orders")
      .where({ id: r.id })
      .update({ order_number: `ORD-${r.id}` });
  }
};

exports.down = async (knex) => {
  await knex.schema.alterTable("orders", (t) => {
    t.dropColumn("order_number");
    t.dropColumn("payment_method");
    t.dropColumn("updated_at");
  });
};