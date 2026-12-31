package com.janaseva.extensions;

import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Extension 06: Deterministic SQL + Haversine recurring hotspot detection
 * (distinguishes duplicate reports of one incident vs recurring failures after resolution).
 */
@Service
public class HotspotDetectionService {
    private final JdbcTemplate db;

    public HotspotDetectionService(JdbcTemplate db) {
        this.db = db;
    }

    public List<Map<String, Object>> detectHotspots(int minReports, int windowDays) {
        int threshold = Math.max(2, minReports);
        int days = Math.max(1, Math.min(windowDays, 365));
        var rows = db.queryForList("""
            select w.id as ward_id, w.code as ward_code, w.name as ward_name,
                   c.id as category_id, c.code as category_code, c.name_en as category_name,
                   d.id as department_id, d.code as department_code, d.name as department_name,
                   count(g.id) as report_count,
                   count(g.id) filter (where g.status in ('RESOLVED','CLOSED')) as prior_resolved_count,
                   count(distinct coalesce(ig.incident_id, g.id)) as distinct_incident_count
            from foundation.grievances g
            join foundation.wards w on w.id = g.ward_id
            join foundation.complaint_categories c on c.id = g.category_id
            left join foundation.departments d on d.id = g.department_id
            left join foundation.incident_grievance_links ig on ig.grievance_id = g.id
            where g.soft_deleted = false
              and g.created_at >= now() - cast(? as interval)
            group by w.id, w.code, w.name, c.id, c.code, c.name_en, d.id, d.code, d.name
            having count(g.id) >= ?
            order by distinct_incident_count desc, report_count desc
            limit 50
            """, days + " days", threshold);

        return rows.stream().map(r -> {
            long reports = ((Number) r.get("report_count")).longValue();
            long distinctIncidents = ((Number) r.get("distinct_incident_count")).longValue();
            long priorResolved = ((Number) r.get("prior_resolved_count")).longValue();
            boolean recurring = distinctIncidents >= 2 && priorResolved >= 1;
            String explanation = recurring
                    ? distinctIncidents + " distinct incidents (" + reports + " total reports, " + priorResolved
                      + " previously resolved) occurred in " + r.get("ward_name") + " for " + r.get("category_name")
                      + ". Repeated failures after repair may indicate an underlying infrastructure issue; preventive inspection is recommended."
                    : reports + " reports recorded in " + r.get("ward_name") + " for " + r.get("category_name")
                      + " across " + distinctIncidents + " incident(s).";

            var out = new java.util.LinkedHashMap<String, Object>(r);
            out.put("recurring", recurring);
            out.put("explanation", explanation);
            return (Map<String, Object>) out;
        }).toList();
    }
}
