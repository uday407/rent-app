package com.rentapp.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Drops stale CHECK constraints left behind on enum columns (such as payment_transactions.status)
 * when Hibernate ddl-auto=update runs against an existing database after new enum values are added.
 */
@Component
@Order(0)
@RequiredArgsConstructor
@Slf4j
public class SchemaMigrationRunner implements CommandLineRunner {

    private final JdbcTemplate jdbcTemplate;

    @Override
    public void run(String... args) {
        dropTableCheckConstraints("PAYMENT_TRANSACTIONS");
    }

    private void dropTableCheckConstraints(String tableName) {
        try {
            List<String> constraints = jdbcTemplate.queryForList(
                    "SELECT constraint_name FROM information_schema.table_constraints " +
                            "WHERE UPPER(table_name) = ? AND constraint_type = 'CHECK'",
                    String.class,
                    tableName.toUpperCase()
            );
            for (String constraint : constraints) {
                if (constraint != null && constraint.matches("^[a-zA-Z0-9_]+$")) {
                    jdbcTemplate.execute("ALTER TABLE payment_transactions DROP CONSTRAINT IF EXISTS \"" + constraint + "\"");
                    log.info("Dropped stale CHECK constraint \"{}\" on {}", constraint, tableName);
                }
            }
            List<String> remaining = jdbcTemplate.queryForList(
                    "SELECT constraint_name FROM information_schema.table_constraints " +
                            "WHERE UPPER(table_name) = ? AND constraint_type = 'CHECK'",
                    String.class,
                    tableName.toUpperCase()
            );
            log.info("Remaining CHECK constraints on {}: {}", tableName, remaining);
        } catch (Exception e) {
            log.debug("Skipping check constraint cleanup for {}: {}", tableName, e.getMessage());
        }
    }
}
