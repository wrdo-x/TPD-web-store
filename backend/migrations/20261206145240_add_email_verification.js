exports.up = async (knex) => {
  await knex.schema.alterTable("users", (table) => {
    table.boolean("is_verified").defaultTo(false);
    table.string("verification_code_hash").nullable();
    table.timestamp("verification_expires_at").nullable();
  });

  await knex("users").update({ is_verified: true });
};

exports.down = async (knex) => {
  await knex.schema.alterTable("users", (table) => {
    table.dropColumn("is_verified");
    table.dropColumn("verification_code_hash");
    table.dropColumn("verification_expires_at");
  });
};
