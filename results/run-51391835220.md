<!-- run_id: 51391835220  outcome: failure -->
<!-- trigger: push  ref: main  sha: 181eba1746aa4db3953ad719464006b6fa4325b6 -->
# PLAN.md §15 — verification SQL, executed

- project ref: `wckdrutwkytwcomrlpib`
- run at: 2026-12-23T17:15:44.018Z
- route: Supabase Management API `/database/query` (the route §16 · WP 2.1 follow-up and `seed-project.yml` prove)
- every statement is a `select`; `assertReadOnly()` refuses anything else.
- migration ledger at start: **20261221000001** (418 applied)

### TEMPORARY DIAGNOSTIC — (R,Q) scenario revenue 0
<!-- at 2026-12-23T17:15:46.511Z -->

- project `50141cd1-9285-4d91-a7d1-dbd91a3ffcb5`, scenario `9a3aecb6-c2b4-462f-b5b9-034ca87608e8`

**All recent runs in the project (both scenarios, newest first):**
  | id                                   | scenario_name                    | status | code_version             | rep_count_done | revenue     | fill_rate | lost_sales_value | engine | created_at                    | error_message |
  |--------------------------------------|----------------------------------|--------|--------------------------|----------------|-------------|-----------|------------------|--------|-------------------------------|---------------|
  | 79c2be4d-6cfe-4ba6-a4c1-761c19d00fab | T=4, S new cap                   | done   | scsim-0.8.0+614aa934e872 | 10             | 270030.7    | 0.7602    | 0.0              | scsim  | 2026-10-20 21:02:19.001199+00 |               |
  | 649e25fc-0204-483a-9dcf-89b76e31c0ec | Policy validation (auto)         | done   | scsim-0.8.0+614aa934e872 | 10             | 389922.0    | 1.0       | 0.0              | scsim  | 2026-10-20 21:00:09.810597+00 |               |
  | f460779e-6a7c-4255-bec4-02d9f16b08b3 | T, S, T=4 Leadtime delay         | done   | scsim-0.8.0+614aa934e872 | 3              | 225060.8333 | 0.5173    | 45134.0          | scsim  | 2026-10-20 20:53:22.518555+00 |               |
  | 80690040-7708-44ca-b891-4e50c5156b72 | Policy validation (auto)         | done   | scsim-0.8.0+614aa934e872 | 10             | 377503.6    | 0.9109    | 0.0              | scsim  | 2026-10-20 20:52:17.677361+00 |               |
  | 0fe3f978-b9a2-4723-953f-3b7df0dc9962 | T, S Leadtime delay              | done   | scsim-0.8.0+614aa934e872 | 10             | 258755.0    | 0.391     | 9979.85          | scsim  | 2026-10-20 20:50:03.45769+00  |               |
  | 269e4723-a237-4c97-bd89-a83774ecffb8 | R, Q Leadtime delay              | done   | scsim-0.8.0+614aa934e872 | 10             | 258755.0    | 0.391     | 9979.85          | scsim  | 2026-10-20 20:18:16.917737+00 |               |
  | 9a0f1db6-8101-4831-b20a-11071002b3d4 | Base-stock Leadtime delay S=320k | done   | scsim-0.8.0+614aa934e872 | 10             | 258755.0    | 0.391     | 9979.85          | scsim  | 2026-10-20 14:41:05.956981+00 |               |
  | 5338a89d-871b-441b-9465-b45643104551 | Policy validation (auto)         | done   | scsim-0.8.0+614aa934e872 | 10             | 389922.0    | 1.0       | 0.0              | scsim  | 2026-10-20 14:39:09.184596+00 |               |
  | 26a4b255-de2c-4cba-aa10-3627d233c986 | Base-stock Leadtime Delay S=480k | done   | scsim-0.8.0+614aa934e872 | 10             | 270030.7    | 1.0       | 0.0              | scsim  | 2026-10-20 14:37:15.879116+00 |               |
  | 10e9bb32-2cf6-4c35-8ed7-89cace77758e | Base-stock Leadtime Delay S=480k | done   | scsim-0.8.0+614aa934e872 | 10             | 270030.7    | 1.0       | 0.0              | scsim  | 2026-10-20 14:36:09.482039+00 |               |
  | 61afa69a-f02e-42cd-a8ff-ce6fd32ec58f | Policy validation (auto)         | done   | scsim-0.8.0+614aa934e872 | 10             | 389922.0    | 1.0       | 0.0              | scsim  | 2026-10-20 14:34:05.414692+00 |               |
  | 0a31cba3-2cd2-4211-b95a-9668e90ae877 | Base-stock Leadtime delay        | done   | scsim-0.8.0+614aa934e872 | 10             | 270030.7    | 1.0       | 0.0              | scsim  | 2026-10-20 13:52:16.725612+00 |               |
  | a1c276e2-0b22-45a4-bf1e-4adf37653584 | Policy validation (auto)         | done   | scsim-0.8.0+614aa934e872 | 10             | 389922.0    | 1.0       | 0.0              | scsim  | 2026-10-20 13:50:22.926027+00 |               |
  | 375aef20-81b7-45a2-8fc8-9af7b480f365 | Min, max Leadtime delay          | done   | scsim-0.8.0+614aa934e872 | 10             | 223755.85   | 0.3952    | 43973.8          | scsim  | 2026-10-20 13:36:09.115012+00 |               |

**Full aggregate_kpis of the newest runs on the named scenario:**

**Mapping warnings on the two Test New runs (154d7032 = the (R,Q) one):**
  (no rows)

**Policy snapshot per recent run — default inventory + overrides:**
- run `79c2be4d-6cfe-4ba6-a4c1-761c19d00fab` · version "T=4, S increase cap S001"
  inventory default: `{"moq": 0, "type": "rop", "basis": "days_of_supply", "rotation": "FIFO", "abc_class": "B", "max_stock": 500, "min_stock": 0, "order_up_to": 200, "ordering_cost": 100, "reorder_point": 50, "coverage_weeks": 8, "rop_q_quantity": 400, "fg_safety_stock": "none", "shelf_life_days": 0, "holding_cost_pct": 0.2, "safety_stock_days": 7, "review_period_days": 1, "safety_stock_method": "fixed_days", "fg_safety_stock_days": 2, "service_level_target": 0.95, "stockout_cost_per_unit": 5, "fg_service_level_target": 0.95}`
  defaults (all families): `{"demand": {"cv": 0.3, "pattern": "stationary", "mean_per_day": 100, "priority_tier": "B", "forecast_method": "exp_smoothing", "delivery_schedule": "", "forecast_bias_pct": 0, "delivery_window_days": 3, "late_penalty_per_day": 5, "trend_pct_per_period": 0, "forecast_horizon_days": 14, "order_size_distribution": "poisson", "seasonality_period_days": 0, "seasonality_amplitude_pct": 0}, "recovery": {"enabled": true, "cost_cap": 25000, "response": [], "trigger_geography": "", "detection_lag_days": 1, "recovery_target_days": 21, "trigger_duration_days": 2, "trigger_magnitude_pct": 25}, "sourcing": {"ratios": {}, "strategy": "single", "supply_share": 0, "contract_type": "contract", "material_price": 0, "primary_source": false, "backup_supplier": "", "min_reliability": 0.85, "failover_trigger": "stockout", "primary_supplier": "", "tertiary_supplier": "", "order_consolidation": "none", "failover_cooldown_days": 7, "failover_threshold_pct": 20, "supplier_capacity_per_day": 0, "max_lead_time_variance_days": 3}, "inventory": {"moq": 0, "type": "rop", "basis": "days_of_supply", "rotation": "FIFO", "abc_class": "B", "max_stock": 500, "min_stock": 0, "order_up_to": 200, "ordering_cost": 100, "reorder_point": 50, "coverage_weeks": 8, "rop_q_quantity": 400, "fg_safety_stock": "none", "shelf_life_days": 0, "holding_cost_pct": 0.2, "safety_stock_days": 7, "review_period_days": 1, "safety_stock_method": "fixed_days", "fg_safety_stock_days": 2, "service_level_target": 0.95, "stockout_cost_per_unit": 5, "fg_service_level_target": 0.95}, "transport": {"mode": "road", "routing": "direct", "vehicles": 5, "load_type": "FTL", "cost_per_km": 1.5, "min_fill_pct": 70, "cost_per_unit": 1, "lead_time_max": 2, "lead_time_min": 0, "lead_time_mode": 1, "lead_time_scale": 1, "lead_time_shape": 2, "capacity_volume_m3": 80, "capacity_weight_kg": 20000, "lead_time_std_days": 0.5, "fixed_dispatch_cost": 50, "lead_time_mean_days": 3, "lead_time_distribution": "normal", "carbon_intensity_kg_per_tkm": 0.062}, "production": {"lot_policy": "epq", "scheduling": "fifo", "setup_cost": 500, "setup_time_hours": 1, "utilization_cap_pct": 85, "capacity_labor_per_day": 0, "capacity_units_per_day": 1000, "lead_time_distribution": "normal", "capacity_machine_per_day": 0, "production_cost_per_unit": 0, "production_lead_time_max": 2, "production_lead_time_min": 0, "production_lead_time_mode": 1, "allocation_priority_weight": 1, "production_lead_time_scale": 1, "production_lead_time_shape": 2, "production_lead_t`
  overrides: `[{"patch": {"primary_source": true}, "scope": "node", "family": "fulfillment", "target_key": "C001::P001"}, {"patch": {"type": "periodic_review", "rop_q_quantity": 100000, "review_period_days": 28}, "scope": "node", "family": "inventory", "target_key": "S001::M001"}, {"patch": {"primary_source": true, "capacity_per_week": 60000}, "scope": "node", "family": "sourcing", "target_key": "S001::M001"}, {"patch": {"type": "periodic_review", "rop_q_quantity": 100000, "review_period_days": 28}, "scope": "node", "family": "inventory", "target_key": "S002::M001"}, {"patch": {"primary_source": false, "capacity_per_week": 40000}, "scope": "node", "family": "sourcing", "target_key": "S002::M001"}, {"patch": {"type": "periodic_review", "rop_q_quantity": 100000, "review_period_days": 28}, "scope": "node", "family": "inventory", "target_key": "S003::M001"}, {"patch": {"primary_source": false, "capacity_per_week": 20000}, "scope": "node", "family": "sourcing", "target_key": "S003::M001"}, {"patch": {"type": "rop", "rop_q_quantity": 100000}, "scope": "node", "family": "inventory", "target_key": "S004::M002"}, {"patch": {"primary_source": true}, "scope": "node", "family": "sourcing", "target_key": "S004::M002"}, {"patch": {"production_capacity": 30000}, "scope": "node", "family": "production", "target_key": "Test Plant::P001"}]`
- run `649e25fc-0204-483a-9dcf-89b76e31c0ec` · version "T=4, S increase cap S001"
  inventory default: `{"moq": 0, "type": "rop", "basis": "days_of_supply", "rotation": "FIFO", "abc_class": "B", "max_stock": 500, "min_stock": 0, "order_up_to": 200, "ordering_cost": 100, "reorder_point": 50, "coverage_weeks": 8, "rop_q_quantity": 400, "fg_safety_stock": "none", "shelf_life_days": 0, "holding_cost_pct": 0.2, "safety_stock_days": 7, "review_period_days": 1, "safety_stock_method": "fixed_days", "fg_safety_stock_days": 2, "service_level_target": 0.95, "stockout_cost_per_unit": 5, "fg_service_level_target": 0.95}`
  defaults (all families): `{"demand": {"cv": 0.3, "pattern": "stationary", "mean_per_day": 100, "priority_tier": "B", "forecast_method": "exp_smoothing", "delivery_schedule": "", "forecast_bias_pct": 0, "delivery_window_days": 3, "late_penalty_per_day": 5, "trend_pct_per_period": 0, "forecast_horizon_days": 14, "order_size_distribution": "poisson", "seasonality_period_days": 0, "seasonality_amplitude_pct": 0}, "recovery": {"enabled": true, "cost_cap": 25000, "response": [], "trigger_geography": "", "detection_lag_days": 1, "recovery_target_days": 21, "trigger_duration_days": 2, "trigger_magnitude_pct": 25}, "sourcing": {"ratios": {}, "strategy": "single", "supply_share": 0, "contract_type": "contract", "material_price": 0, "primary_source": false, "backup_supplier": "", "min_reliability": 0.85, "failover_trigger": "stockout", "primary_supplier": "", "tertiary_supplier": "", "order_consolidation": "none", "failover_cooldown_days": 7, "failover_threshold_pct": 20, "supplier_capacity_per_day": 0, "max_lead_time_variance_days": 3}, "inventory": {"moq": 0, "type": "rop", "basis": "days_of_supply", "rotation": "FIFO", "abc_class": "B", "max_stock": 500, "min_stock": 0, "order_up_to": 200, "ordering_cost": 100, "reorder_point": 50, "coverage_weeks": 8, "rop_q_quantity": 400, "fg_safety_stock": "none", "shelf_life_days": 0, "holding_cost_pct": 0.2, "safety_stock_days": 7, "review_period_days": 1, "safety_stock_method": "fixed_days", "fg_safety_stock_days": 2, "service_level_target": 0.95, "stockout_cost_per_unit": 5, "fg_service_level_target": 0.95}, "transport": {"mode": "road", "routing": "direct", "vehicles": 5, "load_type": "FTL", "cost_per_km": 1.5, "min_fill_pct": 70, "cost_per_unit": 1, "lead_time_max": 2, "lead_time_min": 0, "lead_time_mode": 1, "lead_time_scale": 1, "lead_time_shape": 2, "capacity_volume_m3": 80, "capacity_weight_kg": 20000, "lead_time_std_days": 0.5, "fixed_dispatch_cost": 50, "lead_time_mean_days": 3, "lead_time_distribution": "normal", "carbon_intensity_kg_per_tkm": 0.062}, "production": {"lot_policy": "epq", "scheduling": "fifo", "setup_cost": 500, "setup_time_hours": 1, "utilization_cap_pct": 85, "capacity_labor_per_day": 0, "capacity_units_per_day": 1000, "lead_time_distribution": "normal", "capacity_machine_per_day": 0, "production_cost_per_unit": 0, "production_lead_time_max": 2, "production_lead_time_min": 0, "production_lead_time_mode": 1, "allocation_priority_weight": 1, "production_lead_time_scale": 1, "production_lead_time_shape": 2, "production_lead_t`
  overrides: `[{"patch": {"primary_source": true}, "scope": "node", "family": "fulfillment", "target_key": "C001::P001"}, {"patch": {"type": "periodic_review", "rop_q_quantity": 100000, "review_period_days": 28}, "scope": "node", "family": "inventory", "target_key": "S001::M001"}, {"patch": {"primary_source": true, "capacity_per_week": 60000}, "scope": "node", "family": "sourcing", "target_key": "S001::M001"}, {"patch": {"type": "periodic_review", "rop_q_quantity": 100000, "review_period_days": 28}, "scope": "node", "family": "inventory", "target_key": "S002::M001"}, {"patch": {"primary_source": false, "capacity_per_week": 40000}, "scope": "node", "family": "sourcing", "target_key": "S002::M001"}, {"patch": {"type": "periodic_review", "rop_q_quantity": 100000, "review_period_days": 28}, "scope": "node", "family": "inventory", "target_key": "S003::M001"}, {"patch": {"primary_source": false, "capacity_per_week": 20000}, "scope": "node", "family": "sourcing", "target_key": "S003::M001"}, {"patch": {"type": "rop", "rop_q_quantity": 100000}, "scope": "node", "family": "inventory", "target_key": "S004::M002"}, {"patch": {"primary_source": true}, "scope": "node", "family": "sourcing", "target_key": "S004::M002"}, {"patch": {"production_capacity": 30000}, "scope": "node", "family": "production", "target_key": "Test Plant::P001"}]`
- run `f460779e-6a7c-4255-bec4-02d9f16b08b3` · version "T, S T=4"
  inventory default: `{"moq": 0, "type": "rop", "basis": "days_of_supply", "rotation": "FIFO", "abc_class": "B", "max_stock": 500, "min_stock": 0, "order_up_to": 200, "ordering_cost": 100, "reorder_point": 50, "coverage_weeks": 8, "rop_q_quantity": 400, "fg_safety_stock": "none", "shelf_life_days": 0, "holding_cost_pct": 0.2, "safety_stock_days": 7, "review_period_days": 1, "safety_stock_method": "fixed_days", "fg_safety_stock_days": 2, "service_level_target": 0.95, "stockout_cost_per_unit": 5, "fg_service_level_target": 0.95}`
  defaults (all families): `{"demand": {"cv": 0.3, "pattern": "stationary", "mean_per_day": 100, "priority_tier": "B", "forecast_method": "exp_smoothing", "delivery_schedule": "", "forecast_bias_pct": 0, "delivery_window_days": 3, "late_penalty_per_day": 5, "trend_pct_per_period": 0, "forecast_horizon_days": 14, "order_size_distribution": "poisson", "seasonality_period_days": 0, "seasonality_amplitude_pct": 0}, "recovery": {"enabled": true, "cost_cap": 25000, "response": [], "trigger_geography": "", "detection_lag_days": 1, "recovery_target_days": 21, "trigger_duration_days": 2, "trigger_magnitude_pct": 25}, "sourcing": {"ratios": {}, "strategy": "single", "supply_share": 0, "contract_type": "contract", "material_price": 0, "primary_source": false, "backup_supplier": "", "min_reliability": 0.85, "failover_trigger": "stockout", "primary_supplier": "", "tertiary_supplier": "", "order_consolidation": "none", "failover_cooldown_days": 7, "failover_threshold_pct": 20, "supplier_capacity_per_day": 0, "max_lead_time_variance_days": 3}, "inventory": {"moq": 0, "type": "rop", "basis": "days_of_supply", "rotation": "FIFO", "abc_class": "B", "max_stock": 500, "min_stock": 0, "order_up_to": 200, "ordering_cost": 100, "reorder_point": 50, "coverage_weeks": 8, "rop_q_quantity": 400, "fg_safety_stock": "none", "shelf_life_days": 0, "holding_cost_pct": 0.2, "safety_stock_days": 7, "review_period_days": 1, "safety_stock_method": "fixed_days", "fg_safety_stock_days": 2, "service_level_target": 0.95, "stockout_cost_per_unit": 5, "fg_service_level_target": 0.95}, "transport": {"mode": "road", "routing": "direct", "vehicles": 5, "load_type": "FTL", "cost_per_km": 1.5, "min_fill_pct": 70, "cost_per_unit": 1, "lead_time_max": 2, "lead_time_min": 0, "lead_time_mode": 1, "lead_time_scale": 1, "lead_time_shape": 2, "capacity_volume_m3": 80, "capacity_weight_kg": 20000, "lead_time_std_days": 0.5, "fixed_dispatch_cost": 50, "lead_time_mean_days": 3, "lead_time_distribution": "normal", "carbon_intensity_kg_per_tkm": 0.062}, "production": {"lot_policy": "epq", "scheduling": "fifo", "setup_cost": 500, "setup_time_hours": 1, "utilization_cap_pct": 85, "capacity_labor_per_day": 0, "capacity_units_per_day": 1000, "lead_time_distribution": "normal", "capacity_machine_per_day": 0, "production_cost_per_unit": 0, "production_lead_time_max": 2, "production_lead_time_min": 0, "production_lead_time_mode": 1, "allocation_priority_weight": 1, "production_lead_time_scale": 1, "production_lead_time_shape": 2, "production_lead_t`
  overrides: `[{"patch": {"primary_source": true}, "scope": "node", "family": "fulfillment", "target_key": "C001::P001"}, {"patch": {"type": "periodic_review", "rop_q_quantity": 100000, "review_period_days": 28}, "scope": "node", "family": "inventory", "target_key": "S001::M001"}, {"patch": {"primary_source": true, "capacity_per_week": 30000}, "scope": "node", "family": "sourcing", "target_key": "S001::M001"}, {"patch": {"type": "periodic_review", "rop_q_quantity": 100000, "review_period_days": 28}, "scope": "node", "family": "inventory", "target_key": "S002::M001"}, {"patch": {"primary_source": false, "capacity_per_week": 40000}, "scope": "node", "family": "sourcing", "target_key": "S002::M001"}, {"patch": {"type": "periodic_review", "rop_q_quantity": 100000, "review_period_days": 28}, "scope": "node", "family": "inventory", "target_key": "S003::M001"}, {"patch": {"primary_source": false, "capacity_per_week": 20000}, "scope": "node", "family": "sourcing", "target_key": "S003::M001"}, {"patch": {"type": "rop", "rop_q_quantity": 100000}, "scope": "node", "family": "inventory", "target_key": "S004::M002"}, {"patch": {"primary_source": true}, "scope": "node", "family": "sourcing", "target_key": "S004::M002"}, {"patch": {"production_capacity": 30000}, "scope": "node", "family": "production", "target_key": "Test Plant::P001"}]`
- run `80690040-7708-44ca-b891-4e50c5156b72` · version "T, S T=4"
  inventory default: `{"moq": 0, "type": "rop", "basis": "days_of_supply", "rotation": "FIFO", "abc_class": "B", "max_stock": 500, "min_stock": 0, "order_up_to": 200, "ordering_cost": 100, "reorder_point": 50, "coverage_weeks": 8, "rop_q_quantity": 400, "fg_safety_stock": "none", "shelf_life_days": 0, "holding_cost_pct": 0.2, "safety_stock_days": 7, "review_period_days": 1, "safety_stock_method": "fixed_days", "fg_safety_stock_days": 2, "service_level_target": 0.95, "stockout_cost_per_unit": 5, "fg_service_level_target": 0.95}`
  defaults (all families): `{"demand": {"cv": 0.3, "pattern": "stationary", "mean_per_day": 100, "priority_tier": "B", "forecast_method": "exp_smoothing", "delivery_schedule": "", "forecast_bias_pct": 0, "delivery_window_days": 3, "late_penalty_per_day": 5, "trend_pct_per_period": 0, "forecast_horizon_days": 14, "order_size_distribution": "poisson", "seasonality_period_days": 0, "seasonality_amplitude_pct": 0}, "recovery": {"enabled": true, "cost_cap": 25000, "response": [], "trigger_geography": "", "detection_lag_days": 1, "recovery_target_days": 21, "trigger_duration_days": 2, "trigger_magnitude_pct": 25}, "sourcing": {"ratios": {}, "strategy": "single", "supply_share": 0, "contract_type": "contract", "material_price": 0, "primary_source": false, "backup_supplier": "", "min_reliability": 0.85, "failover_trigger": "stockout", "primary_supplier": "", "tertiary_supplier": "", "order_consolidation": "none", "failover_cooldown_days": 7, "failover_threshold_pct": 20, "supplier_capacity_per_day": 0, "max_lead_time_variance_days": 3}, "inventory": {"moq": 0, "type": "rop", "basis": "days_of_supply", "rotation": "FIFO", "abc_class": "B", "max_stock": 500, "min_stock": 0, "order_up_to": 200, "ordering_cost": 100, "reorder_point": 50, "coverage_weeks": 8, "rop_q_quantity": 400, "fg_safety_stock": "none", "shelf_life_days": 0, "holding_cost_pct": 0.2, "safety_stock_days": 7, "review_period_days": 1, "safety_stock_method": "fixed_days", "fg_safety_stock_days": 2, "service_level_target": 0.95, "stockout_cost_per_unit": 5, "fg_service_level_target": 0.95}, "transport": {"mode": "road", "routing": "direct", "vehicles": 5, "load_type": "FTL", "cost_per_km": 1.5, "min_fill_pct": 70, "cost_per_unit": 1, "lead_time_max": 2, "lead_time_min": 0, "lead_time_mode": 1, "lead_time_scale": 1, "lead_time_shape": 2, "capacity_volume_m3": 80, "capacity_weight_kg": 20000, "lead_time_std_days": 0.5, "fixed_dispatch_cost": 50, "lead_time_mean_days": 3, "lead_time_distribution": "normal", "carbon_intensity_kg_per_tkm": 0.062}, "production": {"lot_policy": "epq", "scheduling": "fifo", "setup_cost": 500, "setup_time_hours": 1, "utilization_cap_pct": 85, "capacity_labor_per_day": 0, "capacity_units_per_day": 1000, "lead_time_distribution": "normal", "capacity_machine_per_day": 0, "production_cost_per_unit": 0, "production_lead_time_max": 2, "production_lead_time_min": 0, "production_lead_time_mode": 1, "allocation_priority_weight": 1, "production_lead_time_scale": 1, "production_lead_time_shape": 2, "production_lead_t`
  overrides: `[{"patch": {"primary_source": true}, "scope": "node", "family": "fulfillment", "target_key": "C001::P001"}, {"patch": {"type": "periodic_review", "rop_q_quantity": 100000, "review_period_days": 28}, "scope": "node", "family": "inventory", "target_key": "S001::M001"}, {"patch": {"primary_source": true, "capacity_per_week": 30000}, "scope": "node", "family": "sourcing", "target_key": "S001::M001"}, {"patch": {"type": "periodic_review", "rop_q_quantity": 100000, "review_period_days": 28}, "scope": "node", "family": "inventory", "target_key": "S002::M001"}, {"patch": {"primary_source": false, "capacity_per_week": 40000}, "scope": "node", "family": "sourcing", "target_key": "S002::M001"}, {"patch": {"type": "periodic_review", "rop_q_quantity": 100000, "review_period_days": 28}, "scope": "node", "family": "inventory", "target_key": "S003::M001"}, {"patch": {"primary_source": false, "capacity_per_week": 20000}, "scope": "node", "family": "sourcing", "target_key": "S003::M001"}, {"patch": {"type": "rop", "rop_q_quantity": 100000}, "scope": "node", "family": "inventory", "target_key": "S004::M002"}, {"patch": {"primary_source": true}, "scope": "node", "family": "sourcing", "target_key": "S004::M002"}, {"patch": {"production_capacity": 30000}, "scope": "node", "family": "production", "target_key": "Test Plant::P001"}]`

**Replication rows for the named scenario's runs:**
  (no rows)

**The project's scenarios (newest first):**
- `d7cdf879-52d3-45f7-b86a-923b05c91717` **T=4, S new cap** — horizon 365d, step day, warmup manual/175, reps 10, seed 1, crn true, primary_kpi fill_rate, from_network false
  demand_model: `{"kind": "poisson", "lambda": 50}`
  disruptions: `[{"target": "supplier:S001", "start_day": 203, "target_type": "node", "duration_days": 70, "magnitude_pct": 100}]`
- `5217b073-8605-492e-aab9-d01980d2d2f2` **T, S, T=4 Leadtime delay** — horizon 365d, step day, warmup manual/175, reps 3, seed 1, crn true, primary_kpi fill_rate, from_network false
  demand_model: `{"kind": "poisson", "lambda": 50}`
  disruptions: `[{"target": "supplier:S001", "start_day": 203, "target_type": "node", "duration_days": 70, "magnitude_pct": 100}]`
- `e54a7660-8fef-4078-9355-03944a8cba1b` **T, S Leadtime delay** — horizon 365d, step day, warmup manual/175, reps 10, seed 1, crn true, primary_kpi fill_rate, from_network false
  demand_model: `{"kind": "poisson", "lambda": 50}`
  disruptions: `[{"target": "supplier:S001", "start_day": 203, "target_type": "node", "duration_days": 70, "magnitude_pct": 100}]`
- `824dac44-6ceb-4507-9127-7206bfedde8e` **R, Q Leadtime delay** — horizon 365d, step day, warmup manual/175, reps 10, seed 1, crn true, primary_kpi fill_rate, from_network false
  demand_model: `{"kind": "poisson", "lambda": 50}`
  disruptions: `[{"target": "supplier:S001", "start_day": 203, "target_type": "node", "duration_days": 70, "magnitude_pct": 100}]`
- `4e621a09-e018-450d-9cc5-bd5cfca2887c` **Base-stock Leadtime delay S=320k** — horizon 365d, step day, warmup manual/175, reps 10, seed 1, crn true, primary_kpi fill_rate, from_network false
  demand_model: `{"kind": "poisson", "lambda": 50}`
  disruptions: `[{"target": "supplier:S001", "start_day": 203, "target_type": "node", "duration_days": 70, "magnitude_pct": 100}]`
- `7f8453fd-e7f6-4c34-9038-bb7b211e2bce` **Base-stock Leadtime Delay S=480k** — horizon 365d, step day, warmup manual/175, reps 10, seed 1, crn true, primary_kpi fill_rate, from_network false
  demand_model: `{"kind": "poisson", "lambda": 50}`
  disruptions: `[{"target": "supplier:S001", "start_day": 203, "target_type": "node", "duration_days": 70, "magnitude_pct": 100}]`

### D205 — /admin's users: the list the page reads, and the three org facts
<!-- at 2026-12-23T17:15:56.055Z -->

**A · Accounts by role and state** (the population /admin/users should list):
  | role        | is_active | accounts |
  |-------------|-----------|----------|
  | modeler     | true      | 1        |
  | super_admin | true      | 2        |
  | user        | true      | 25       |

**B · What `v_admin_user_usage` returns to a reader who carries no GUC and no
session** — the browser's shape (D155). The Management API runs as the owner, so
this is the view's OWN predicate answering, not a grant:
  | accounts | view_rows | predicate_for_this_reader |
  |----------|-----------|---------------------------|
  | 28       | 0         | false                     |

**C · Per organization: the three authors of "who is in it"** — `organization_id`
(the authority, D13), the `organization_members` rows (the Organizations page's
Members figure), and the `organization` text copy:
  | organization           | status | by_uuid | member_rows | by_text |
  |------------------------|--------|---------|-------------|---------|
  | ACCURATE-AA            | active | 6       | 22          | 6       |
  | ACCURATE-AU            | active | 2       | 2           | 2       |
  | ACCURATE-Aumovio       | active | 3       | 22          | 3       |
  | ACCURATE-DeltaDAO      | active | 1       | 1           | 1       |
  | ACCURATE-ES            | active | 1       | 2           | 1       |
  | ACCURATE-Fraunhofer    | active | 1       | 1           | 1       |
  | ACCURATE-IMT           | active | 4       | 5           | 4       |
  | ACCURATE-Simavi        | active | 2       | 2           | 2       |
  | ACCURATE-TRON          | active | 2       | 20          | 2       |
  | GUEST                  | active | 4       | 5           | 4       |
  | HWR                    | active | 1       | 6           | 1       |
  | SuReSuite-default-2026 | active | 1       | 3           | 1       |

**D · Contradictions between `organization_members` and `organization_id`:**
  | member_rows_in_another_org | of_which_owner_or_admin | accounts_missing_their_row | accounts_without_org | text_copy_disagrees |
  |----------------------------|-------------------------|----------------------------|----------------------|---------------------|
  | 63                         | 5                       | 0                          | 0                    | 0                   |

**E · Org roles held, by whether the row agrees with the account's org:**
  | org_role | agrees | app_role    | rows |
  |----------|--------|-------------|------|
  | admin    | false  | super_admin | 1    |
  | admin    | false  | user        | 4    |
  | admin    | true   | super_admin | 1    |
  | admin    | true   | user        | 2    |
  | member   | false  | super_admin | 3    |
  | member   | false  | user        | 55   |
  | member   | true   | modeler     | 1    |
  | member   | true   | super_admin | 1    |
  | member   | true   | user        | 23   |

**F · Suspended accounts that signed in AFTER they were suspended** (the login
never reads `is_active`; the sign-in rows exist since D185):
  | suspended_accounts | suspension_not_in_log | sign_ins_after |
  |--------------------|-----------------------|----------------|
  | 0                  | 0                     | 0              |

**G · What the Overview's zeros may be hiding:**
  | usage_rows | usage_rows_mtd | organizations | projects | active_super_admins |
  |------------|----------------|---------------|----------|---------------------|
  | 165        | 30             | 12            | 10       | 2                   |

### WP 9.4 — the validated baseline: by name, and by role (D227)
<!-- at 2026-12-23T17:16:07.934Z -->

**A · Per project: scenarios named like the baseline, and baselines by role.** More
than one named row is the rename/duplicate shape the name lookup produced; after the
deploy every project with a validation run should read exactly one by role:
  | project                                            | named_baseline | by_role | rows_with_column | scenarios |
  |----------------------------------------------------|----------------|---------|------------------|-----------|
  | Aumovio                                            | 1              | 1       | 8                | 8         |
  | Demo — Control Unit Supply Network                 | 1              | 1       | 6                | 6         |
  | Demo — Large Network (100 products, 500 suppliers) | 0              | 0       | 3                | 3         |
  | Example — 1P/2M/3S                                 | 1              | 1       | 1                | 1         |
  | Project AA - ver3                                  | 0              | 0       | 3                | 3         |
  | Project AA - version 3                             | 1              | 1       | 8                | 8         |
  | Project TRON - version 2                           | 1              | 1       | 4                | 4         |
  | Test_MTS                                           | 1              | 1       | 43               | 43        |
  | Test_Simulation                                    | 1              | 1       | 16               | 16        |

**B · Active model cards whose evidence run belongs to a scenario that is NOT the
project's baseline by role** — should be 0 after the deploy:
  | cards_off_baseline |
  |--------------------|
  | 0                  |

### Phase 10 · WP 10.1–10.8 — versions by content, the stored graph state, Validated Models, engines and RunKeys, D248, result tiers, capacity, the training set
<!-- at 2026-12-23T17:16:10.851Z -->

**(1) D241 — policy versions vs the contents they hold:**
  | versions | distinct_contents | same_content_duplicates | no_hash |
  |----------|-------------------|-------------------------|---------|
  | 119      | 102               | 17                      | 0       |
**(2) D242 — active model cards and the content triples they cover:**
  | active_cards | distinct_triples |
  |--------------|------------------|
  | 34           | 34               |
**(3) policy version numbers (after the merge):**
  | versions | numbered | distinct_numbers |
  |----------|----------|------------------|
  | 119      | 119      | 102              |
**(4) graph versions (after the merge: every row numbered, levels where the snapshot supports them):**
  | versions | distinct_contents | numbered | with_firm_level | with_process_level |
  |----------|-------------------|----------|-----------------|--------------------|
  | 49       | 49                | 49       | 46              | 47                 |
**(5) the stored graph state:**
  | projects_with_state | dirty | stored_clean | projects |
  |---------------------|-------|--------------|----------|
  | 10                  | 0     | 10           | 10       |
**(6) analysis runs by kind and level:**
  | analysis_kind     | input_scope | status    | runs | with_graph_version |
  |-------------------|-------------|-----------|------|--------------------|
  | combine_etl       | all         | succeeded | 1    | 0                  |
  | combine_etl       | process     | succeeded | 1    | 1                  |
  | critical_nodes    | all         | succeeded | 1    | 0                  |
  | critical_nodes    | process     | succeeded | 6    | 6                  |
  | network_metrics   | all         | succeeded | 3    | 0                  |
  | network_metrics   | firm        | running   | 1    | 1                  |
  | network_metrics   | firm        | succeeded | 5    | 5                  |
  | nexus_stress      | simulation  | succeeded | 12   | 12                 |
  | process_structure | process     | succeeded | 13   | 13                 |
  | product_metrics   | process     | running   | 1    | 1                  |
  | product_metrics   | process     | succeeded | 4    | 4                  |
  | prominence        | firm        | succeeded | 6    | 6                  |
**(7) Validated Models (before the merge this errors: the columns deploy with it):**
  | status     | models | with_protocol | backfilled | unknown_keys_total | with_engine |
  |------------|--------|---------------|------------|--------------------|-------------|
  | active     | 34     | 34            | 1          | 3                  | 34          |
  | revoked    | 1      | 1             | 0          | 0                  | 1           |
  | superseded | 19     | 19            | 0          | 0                  | 19          |
**(8) `sim_engines` (after the merge, scsim should carry the worker's build):**
  | slug          | status  | version | code_version             | reported_at                   |
  |---------------|---------|---------|--------------------------|-------------------------------|
  | legacy-worker | retired |         |                          |                               |
  | scsim         | active  | 0.8.3   | scsim-0.8.3+14f9782c399a | 2026-12-23 15:11:04.892669+00 |
**(9) run rows and their bindings (history has no RunKey by design):**
  | runs | with_engine | with_run_key | exploratory | with_overrides | last_7_days |
  |------|-------------|--------------|-------------|----------------|-------------|
  | 200  | 200         | 197          | 114         | 24             | 0           |
**(10) D248 — `_`-prefixed SECURITY DEFINER functions the API roles can execute:**
  (no rows)
**(11) the `run-results` bucket:**
  | id          | public | file_size_limit |
  |-------------|--------|-----------------|
  | run-results | false  |                 |
- **(12) D246 — the series sweep's schedule** — QUERY FAILED: `HTTP 400: {"message":"Failed to run sql query: ERROR:  42P01: relation \"cron.job\" does not exist\nLINE 1: select jobname, schedule, active from cron.job where jobname = 'run-series-sweep'\n                                              ^\n"}`
**(13) completed runs by retention — Parquet objects against JSONB-era series:**
  | retention | runs | in_parquet | with_expiry | expired | parquet_bytes | jsonb_bytes |
  |-----------|------|------------|-------------|---------|---------------|-------------|
  | evidence  | 40   | 40         | 0           | 0       | 753433        | 0           |
  | standard  | 160  | 157        | 160         | 0       | 7159097       | 0           |
**(14) organization plans (after the merge every organization starts at 90 days):**
  | organizations | with_compute_quota | with_storage_quota | with_concurrency_cap | retention_90_days | retention_unlimited |
  |---------------|--------------------|--------------------|----------------------|-------------------|---------------------|
  | 12            | 0                  | 0                  | 0                    | 12                | 0                   |
**(15) role shares, and the ledger by kind (a post-merge run with no `dispatch` row skipped admission — D252):**
  | source               | scope   | kind     | rows | rep_weeks |
  |----------------------|---------|----------|------|-----------|
  | plan_role_allowances | default | analyst  | 1    |           |
  | plan_role_allowances | default | editor   | 1    |           |
  | plan_role_allowances | default | owner    | 1    |           |
  | plan_role_allowances | default | viewer   | 1    |           |
  | run_usage            | all     | complete | 248  | 300272    |
  | run_usage            | all     | dispatch | 248  | 300272    |
**(16) the training set (empty is a true reading until a Validated Model's runs complete after the merge):**
  | project_id                           | models | graph_versions | runs | replications | feature_kind_seeded |
  |--------------------------------------|--------|----------------|------|--------------|---------------------|
  | 3750c886-2850-4d7f-b3c5-3d8118c06f2c | 20     | 1              | 47   | 2605         | 1                   |
  | 50141cd1-9285-4d91-a7d1-dbd91a3ffcb5 | 17     | 1              | 32   | 308          | 1                   |
  | 22bf0ca7-88cd-4e4f-8a33-c850fa3a852b | 7      | 1              | 4    | 71           | 1                   |
  | ebbdec67-4cf7-4df9-974a-0fdcbed63b08 | 3      | 1              | 5    | 60           | 1                   |
  | 71d40a72-f350-44f0-a887-6087713a8df5 | 1      | 1              | 5    | 45           | 1                   |
  | 6d721b5d-ca53-4be8-9a40-e668a5387e1b | 4      | 1              | 2    | 40           | 1                   |

### Phase 11 · WP 11.1–11.4 — a version per level, the simulation scope, the bindings, the lineage
<!-- at 2026-12-23T17:16:37.405Z -->

**(1) level versions per project and level (numbers are per LEVEL; a project with history has every level from v1):**
  | project_id                           | level      | versions | highest_no | first_snapshot_gone |
  |--------------------------------------|------------|----------|------------|---------------------|
  | 16a68569-5fcb-43ef-b2bc-1dc62a31617e | firm       | 1        | 1          | 0                   |
  | 16a68569-5fcb-43ef-b2bc-1dc62a31617e | process    | 1        | 1          | 0                   |
  | 16a68569-5fcb-43ef-b2bc-1dc62a31617e | product    | 1        | 1          | 0                   |
  | 16a68569-5fcb-43ef-b2bc-1dc62a31617e | simulation | 1        | 1          | 0                   |
  | 22bf0ca7-88cd-4e4f-8a33-c850fa3a852b | firm       | 2        | 2          | 0                   |
  | 22bf0ca7-88cd-4e4f-8a33-c850fa3a852b | process    | 9        | 9          | 0                   |
  | 22bf0ca7-88cd-4e4f-8a33-c850fa3a852b | product    | 9        | 9          | 0                   |
  | 22bf0ca7-88cd-4e4f-8a33-c850fa3a852b | simulation | 9        | 9          | 0                   |
  | 3750c886-2850-4d7f-b3c5-3d8118c06f2c | firm       | 1        | 1          | 0                   |
  | 3750c886-2850-4d7f-b3c5-3d8118c06f2c | process    | 1        | 1          | 0                   |
  | 3750c886-2850-4d7f-b3c5-3d8118c06f2c | product    | 2        | 2          | 0                   |
  | 3750c886-2850-4d7f-b3c5-3d8118c06f2c | simulation | 2        | 2          | 0                   |
  | 50141cd1-9285-4d91-a7d1-dbd91a3ffcb5 | firm       | 1        | 1          | 0                   |
  | 50141cd1-9285-4d91-a7d1-dbd91a3ffcb5 | process    | 1        | 1          | 0                   |
  | 50141cd1-9285-4d91-a7d1-dbd91a3ffcb5 | product    | 1        | 1          | 0                   |
  | 50141cd1-9285-4d91-a7d1-dbd91a3ffcb5 | simulation | 1        | 1          | 0                   |
  | 6c594fe2-1a50-4dbc-b730-0ac1f50a6d57 | firm       | 1        | 1          | 0                   |
  | 6c594fe2-1a50-4dbc-b730-0ac1f50a6d57 | process    | 1        | 1          | 0                   |
  | 6c594fe2-1a50-4dbc-b730-0ac1f50a6d57 | product    | 1        | 1          | 0                   |
  | 6c594fe2-1a50-4dbc-b730-0ac1f50a6d57 | simulation | 1        | 1          | 0                   |
  | 6d721b5d-ca53-4be8-9a40-e668a5387e1b | firm       | 5        | 5          | 0                   |
  | 6d721b5d-ca53-4be8-9a40-e668a5387e1b | process    | 1        | 1          | 0                   |
  | 6d721b5d-ca53-4be8-9a40-e668a5387e1b | product    | 4        | 4          | 0                   |
  | 6d721b5d-ca53-4be8-9a40-e668a5387e1b | simulation | 4        | 4          | 0                   |
  | 71d40a72-f350-44f0-a887-6087713a8df5 | firm       | 2        | 2          | 0                   |
  | 71d40a72-f350-44f0-a887-6087713a8df5 | process    | 2        | 2          | 0                   |
  | 71d40a72-f350-44f0-a887-6087713a8df5 | product    | 1        | 1          | 0                   |
  | 71d40a72-f350-44f0-a887-6087713a8df5 | simulation | 2        | 2          | 0                   |
  | 8724f960-b612-4bd5-a010-ab3250849f6a | firm       | 1        | 1          | 0                   |
  | 8724f960-b612-4bd5-a010-ab3250849f6a | process    | 1        | 1          | 0                   |
  | 8724f960-b612-4bd5-a010-ab3250849f6a | product    | 1        | 1          | 0                   |
  | 8724f960-b612-4bd5-a010-ab3250849f6a | simulation | 1        | 1          | 0                   |
  | ebbdec67-4cf7-4df9-974a-0fdcbed63b08 | firm       | 1        | 1          | 0                   |
  | ebbdec67-4cf7-4df9-974a-0fdcbed63b08 | process    | 4        | 4          | 0                   |
  | ebbdec67-4cf7-4df9-974a-0fdcbed63b08 | product    | 4        | 4          | 0                   |
  | ebbdec67-4cf7-4df9-974a-0fdcbed63b08 | simulation | 4        | 4          | 0                   |
  | ec22cdcd-6570-4574-80ee-4757f0e994d8 | firm       | 1        | 1          | 0                   |
  | ec22cdcd-6570-4574-80ee-4757f0e994d8 | process    | 14       | 14         | 0                   |
  | ec22cdcd-6570-4574-80ee-4757f0e994d8 | product    | 6        | 6          | 0                   |
  | ec22cdcd-6570-4574-80ee-4757f0e994d8 | simulation | 14       | 14         | 0                   |
**(2) snapshot tuples (a NULL is right only where the hash is NULL; the two `_unregistered` columns must be 0):**
  | snapshots | no_product | no_process | no_firm | no_simulation | firm_hash_unregistered | sim_hash_unregistered |
  |-----------|------------|------------|---------|---------------|------------------------|-----------------------|
  | 49        | 2          | 2          | 3       | 2             | 0                      | 0                     |
**(3) Validated Models (`could_have_learnt` must be 0 — the backfill read every model's own snapshot):**
  | status     | models | bind_simulation_scope | composite_only | could_have_learnt |
  |------------|--------|-----------------------|----------------|-------------------|
  | active     | 34     | 34                    | 0              | 0                 |
  | revoked    | 1      | 1                     | 0              | 0                 |
  | superseded | 19     | 19                    | 0              | 0                 |
**(4) runs (every run dispatched after the merge is RunKey v2 with a simulation version):**
  | run_key_version | runs | with_simulation_hash | with_simulation_version | last_day |
  |-----------------|------|----------------------|-------------------------|----------|
  | 2               | 197  | 197                  | 197                     | 0        |
  | none            | 3    | 0                    | 0                       | 0        |
**(5) analysis runs (scope `all` names no level version by design):**
  | input_scope | status    | runs | with_level_version |
  |-------------|-----------|------|--------------------|
  | all         | succeeded | 5    | 0                  |
  | firm        | running   | 1    | 1                  |
  | firm        | succeeded | 11   | 11                 |
  | process     | running   | 1    | 1                  |
  | process     | succeeded | 24   | 24                 |
  | simulation  | succeeded | 12   | 12                 |
**(6) the simulation scope now vs the newest snapshot (`false` with `dirty` true is an edit not yet captured, not a fault):**
  | project_id                           | dirty | stored_equals_newest | live_is_a_version |
  |--------------------------------------|-------|----------------------|-------------------|
  | 16a68569-5fcb-43ef-b2bc-1dc62a31617e | false | true                 | 1                 |
  | 22bf0ca7-88cd-4e4f-8a33-c850fa3a852b | false | true                 | 1                 |
  | 3750c886-2850-4d7f-b3c5-3d8118c06f2c | false | true                 | 1                 |
  | 50141cd1-9285-4d91-a7d1-dbd91a3ffcb5 | false | true                 | 1                 |
  | 6c594fe2-1a50-4dbc-b730-0ac1f50a6d57 | false | true                 | 1                 |
  | 6d721b5d-ca53-4be8-9a40-e668a5387e1b | false | true                 | 1                 |
  | 71d40a72-f350-44f0-a887-6087713a8df5 | false | true                 | 1                 |
  | 8724f960-b612-4bd5-a010-ab3250849f6a | false | true                 | 1                 |
  | ebbdec67-4cf7-4df9-974a-0fdcbed63b08 | false | true                 | 1                 |
  | ec22cdcd-6570-4574-80ee-4757f0e994d8 | false | false                | 0                 |
**(7) the training set (simulation versions ≤ composites; equal when no deep-tier-only change separated two runs):**
  | project_id                           | simulation_versions | composites | runs | replications |
  |--------------------------------------|---------------------|------------|------|--------------|
  | 3750c886-2850-4d7f-b3c5-3d8118c06f2c | 1                   | 1          | 47   | 2605         |
  | 50141cd1-9285-4d91-a7d1-dbd91a3ffcb5 | 1                   | 1          | 32   | 308          |
  | 22bf0ca7-88cd-4e4f-8a33-c850fa3a852b | 1                   | 1          | 4    | 71           |
  | ebbdec67-4cf7-4df9-974a-0fdcbed63b08 | 1                   | 1          | 5    | 60           |
  | 71d40a72-f350-44f0-a887-6087713a8df5 | 1                   | 1          | 5    | 45           |
  | 6d721b5d-ca53-4be8-9a40-e668a5387e1b | 1                   | 1          | 2    | 40           |
**(8) doors (the first three and `insert_policies` must be false/0; the tuple read must be true):**
  | anon_inserts_snapshot | anon_inserts_level | anon_registers | anon_reads_tuple | insert_policies |
  |-----------------------|--------------------|----------------|------------------|-----------------|
  | false                 | false              | false          | true             | 0               |
**(9) `network_metrics` / `prominence` runs keyed on a level (any row here is what D240's drop waits for):**
  | analysis_kind   | input_scope | runs | latest                        |
  |-----------------|-------------|------|-------------------------------|
  | network_metrics | firm        | 6    | 2026-11-12 14:08:30.572852+00 |
  | prominence      | firm        | 6    | 2026-11-12 14:08:35.368166+00 |

### Phase 12 · WP 12.2–12.3 — what a library would pull, and who a key is
<!-- at 2026-12-23T17:16:51.411Z -->

**(1) dataset snapshots by project — `max_json_bytes` is the uncompressed response body:**
  | project_id                           | versions | max_json_bytes | avg_json_bytes | max_stored_bytes |
  |--------------------------------------|----------|----------------|----------------|------------------|
  | 6c594fe2-1a50-4dbc-b730-0ac1f50a6d57 | 1        | 2037028        | 2037028        | 367483           |
  | ec22cdcd-6570-4574-80ee-4757f0e994d8 | 14       | 1154407        | 940595         | 98247            |
  | 6d721b5d-ca53-4be8-9a40-e668a5387e1b | 9        | 592370         | 416444         | 117413           |
  | 8724f960-b612-4bd5-a010-ab3250849f6a | 2        | 534735         | 309701         | 167004           |
  | 22bf0ca7-88cd-4e4f-8a33-c850fa3a852b | 10       | 529780         | 419013         | 165728           |
  | ebbdec67-4cf7-4df9-974a-0fdcbed63b08 | 4        | 293893         | 141098         | 17693            |
  | 71d40a72-f350-44f0-a887-6087713a8df5 | 4        | 15790          | 11404          | 5174             |
  | 50141cd1-9285-4d91-a7d1-dbd91a3ffcb5 | 1        | 2278           | 2278           | 917              |
  | 3750c886-2850-4d7f-b3c5-3d8118c06f2c | 2        | 2277           | 2276           | 908              |
  | 16a68569-5fcb-43ef-b2bc-1dc62a31617e | 2        | 1960           | 1720           | 1044             |
**(2) largest dataset snapshots (`inputs` is what a simulation needs; `network` only the analyses):**
  | id                                   | project_id                           | schema_version | json_bytes | inputs_bytes | network_bytes |
  |--------------------------------------|--------------------------------------|----------------|------------|--------------|---------------|
  | 7fe46c6b-5671-4e17-b7e9-11d6c4d3fc7b | 6c594fe2-1a50-4dbc-b730-0ac1f50a6d57 | 3              | 2037028    | 1589285      | 447697        |
  | 5ceebcdb-ebce-4a2a-8532-1d7d738ca52b | ec22cdcd-6570-4574-80ee-4757f0e994d8 | 3              | 1154407    | 1154251      | 110           |
  | 32ab66f8-a01c-40e1-bc37-c4fd7521ab65 | ec22cdcd-6570-4574-80ee-4757f0e994d8 | 3              | 1149601    | 1149445      | 110           |
  | d8baa962-8de2-4245-b9eb-ea7caede8614 | ec22cdcd-6570-4574-80ee-4757f0e994d8 | 3              | 1139982    | 1139826      | 110           |
  | 7af2b97e-9e82-4b4d-9aec-1c4717cab43f | ec22cdcd-6570-4574-80ee-4757f0e994d8 | 3              | 1130356    | 1130200      | 110           |
**(3) policy snapshots:**
  | versions | max_json_bytes | avg_json_bytes |
  |----------|----------------|----------------|
  | 119      | 135527         | 44344          |
**(4) API keys (`with_creator` < `keys` means some keys could not become personal):**
  | env  | keys | with_creator | not_revoked |
  |------|------|--------------|-------------|
  | live | 2    | 2            | 2           |
  | test | 5    | 5            | 3           |

### Phase 15 · WP 15.7 — the engine build ledger and archive
<!-- at 2026-12-23T17:16:59.994Z -->

**(0) engine labels on runs (`names_a_build` is true for every run computed since WP 15.1 deployed):**
  | code_version             | names_a_build | runs | first_run  | last_run   |
  |--------------------------|---------------|------|------------|------------|
  | scsim-0.8.3+a9b1181753c3 | true          | 32   | 2026-11-09 | 2026-12-03 |
  | scsim-0.8.3+3a5c01d64236 | true          | 4    | 2026-10-28 | 2026-11-04 |
  | scsim-0.8.1+d5de1f446e99 | true          | 4    | 2026-10-27 | 2026-10-27 |
  | scsim-0.8.1+6483d4e3f6f6 | true          | 17   | 2026-10-21 | 2026-10-27 |
  | scsim-0.8.1+84cc3f4faaa9 | true          | 2    | 2026-10-21 | 2026-10-21 |
  | scsim-0.8.0+614aa934e872 | true          | 137  | 2026-10-11 | 2026-10-20 |
  | scsim-0.6.1              | false         | 1    | 2026-10-03 | 2026-10-03 |
  | scsim-0.2.1              | false         | 3    | 2026-07-12 | 2026-07-12 |
**(1) labels on runs vs the ledger (`labels_missing_from_ledger` must be 0 — the backfill and the run trigger record every one):**
  | labels_on_runs | labels_missing_from_ledger |
  |----------------|----------------------------|
  | 8              | 0                          |
**(2) the ledger (`backfill` rows are history and carry no digests; a `worker_report` row after the merge carries digests, commit and image):**
  | first_seen_by | builds | content_named | with_digests | with_commit | with_image | withdrawn |
  |---------------|--------|---------------|--------------|-------------|------------|-----------|
  | backfill      | 6      | 0             | 0            | 0           | 0          | 0         |
  | worker_report | 10     | 10            | 10           | 10          | 10         | 0         |
**(3) registry vs ledger (after the worker deploys, scsim's `code_version` names a build and its row carries the deploy's commit):**
  | slug          | status  | code_version             | reported_at                   | first_seen_by | commit_sha                               | has_image | withdrawn_at |
  |---------------|---------|--------------------------|-------------------------------|---------------|------------------------------------------|-----------|--------------|
  | legacy-worker | retired |                          |                               |               |                                          | false     |              |
  | scsim         | active  | scsim-0.8.3+14f9782c399a | 2026-12-23 15:11:04.892669+00 | worker_report | bdce6a9431bef4d82063add9d3ace97df855820c | true      |              |
**(4) runs since the first non-backfill build (every completed one names a build):**
  | names_a_build | status | runs |
  |---------------|--------|------|
  | true          | done   | 196  |
**(5) the bucket (after the first publish with `--backfill`, `versions_json` is 1 and every committed wheel set is archived):**
  | index_json | versions_json | wheels | scsim_wheels |
  |------------|---------------|--------|--------------|
  | 1          | 1             | 149    | 74           |

### Phase 18 · WP 18.2 — the run calendar and the project window (§4 D318)
<!-- at 2026-12-23T17:17:09.078Z -->

**(1) runs by calendar source (`backfill` = runs before the migration; `dispatch` = runs since; `(none)` only where the project has no start):**
  | source   | runs | with_calendar | first_run  | last_run   |
  |----------|------|---------------|------------|------------|
  | (none)   | 4    | 0             | 2026-07-12 | 2026-11-04 |
  | backfill | 164  | 164           | 2026-10-03 | 2026-10-28 |
  | dispatch | 32   | 32            | 2026-11-09 | 2026-12-03 |
**(2) a run whose project has a start but which carries no calendar** (must be 0):
  | n |
  |---|
  | 1 |
**(3) a backfilled run whose calendar is neither its project's start nor the 31 December WP 18.3 replaced** (must be 0):
  | n |
  |---|
  | 0 |
**(4) a RunKey spec that names the calendar** (must be 0):
  | n |
  |---|
  | 0 |
**(7) a project still carrying the day-early window (31 Dec → 30 Dec)** (must be 0):
  | n |
  |---|
  | 0 |
**(5) every project — its window in weeks (the engine runs 52–520) and its runs by calendar source:**
  | name                                                 | simulation_start | simulation_end | window_weeks | runs | backfilled | dispatched |
  |------------------------------------------------------|------------------|----------------|--------------|------|------------|------------|
  | Test_MTS                                             | 2026-01-01       | 2026-12-31     | 52           | 80   | 64         | 16         |
  | Project AA - version 3                               | 2026-01-01       | 2026-12-31     | 52           | 44   | 41         | 3          |
  | Test_Simulation                                      | 2026-01-01       | 2026-12-31     | 52           | 36   | 36         | 0          |
  | Aumovio                                              | 2026-01-01       | 2026-12-31     | 52           | 17   | 17         | 0          |
  | Demo — Control Unit Supply Network                   | 2025-01-16       | 2027-01-14     | 104          | 8    | 0          | 7          |
  | Demo — Large Network (100 products, 500 suppliers)   | 2025-05-08       | 2027-05-06     | 104          | 6    | 0          | 6          |
  | Project TRON - version 2                             | 2026-01-01       | 2026-12-31     | 52           | 6    | 6          | 0          |
  | Example — 1P/2M/3S                                   |                  |                |              | 3    | 0          | 0          |
  | Demo — Large Network (100 products, 1 000 suppliers) |                  |                |              | 0    | 0          | 0          |
  | Project AA - ver3                                    | 2024-01-01       | 2024-12-31     | 53           | 0    | 0          | 0          |
**(6) per project — scenarios with a start entered in calendar time (adoption), and scenarios the Lab will warn run another length than the window (informational):**
  | name                                               | scenarios | with_calendar_start | horizon_differs_from_window |
  |----------------------------------------------------|-----------|---------------------|-----------------------------|
  | Test_MTS                                           | 43        | 0                   | 0                           |
  | Test_Simulation                                    | 16        | 0                   | 0                           |
  | Aumovio                                            | 8         | 0                   | 8                           |
  | Project AA - version 3                             | 8         | 0                   | 0                           |
  | Demo — Control Unit Supply Network                 | 6         | 0                   | 1                           |
  | Project TRON - version 2                           | 4         | 0                   | 4                           |
  | Demo — Large Network (100 products, 500 suppliers) | 3         | 0                   | 0                           |
  | Project AA - ver3                                  | 3         | 0                   | 3                           |
  | Example — 1P/2M/3S                                 | 1         | 0                   | 0                           |

### AI agents §30 — which Validated Model the chat follows, and whether it reports drift the page does not
<!-- at 2026-12-23T17:17:19.722Z -->

**(1) active Validated Models.** `policy_matches` false on rank 1 while true on another row is the disagreement: before a865ebf the chat followed rank 1 and reported policy drift (in its wording then, "a newer policy exists"; since a865ebf, "the project's policies no longer match the ones it was validated with") about a project the page shows as validated. `inputs_match` is blank when the stored state is dirty (not read, never guessed).
  | project_name                       | project  | rank | model                      | validated_at        | policy_matches | binds_sim_scope | inputs_match | composite_matches | state_dirty | has_dataset_version |
  |------------------------------------|----------|------|----------------------------|---------------------|----------------|-----------------|--------------|-------------------|-------------|---------------------|
  | Aumovio                            | 6d721b5d | 1    | Validated model            | 2026-10-27 11:22:19 | true           | true            | true         | true              | false       | true                |
  | Aumovio                            | 6d721b5d | 2    | Validated model            | 2026-10-27 10:14:12 | true           | true            | true         | true              | false       | true                |
  | Demo — Control Unit Supply Network | 71d40a72 | 1    | Validated model            | 2026-11-12 15:16:14 | false          | true            | true         | true              | false       | true                |
  | Project AA - version 3             | 22bf0ca7 | 1    | s, S but MTS               | 2026-10-15 16:39:14 | false          | true            | true         | true              | false       | true                |
  | Project AA - version 3             | 22bf0ca7 | 2    | Reduced s, S               | 2026-10-15 16:14:20 | false          | true            | true         | true              | false       | true                |
  | Project AA - version 3             | 22bf0ca7 | 3    | Validated model            | 2026-10-12 10:39:27 | false          | true            | true         | true              | false       | true                |
  | Project TRON - version 2           | ebbdec67 | 1    | Validated model            | 2026-10-28 09:27:33 | true           | true            | true         | true              | false       | true                |
  | Project TRON - version 2           | ebbdec67 | 2    | Validated model            | 2026-10-27 16:28:21 | false          | true            | true         | true              | false       | true                |
  | Test_MTS                           | 3750c886 | 1    | T, S                       | 2026-10-21 21:32:50 | true           | true            | true         | true              | false       | true                |
  | Test_MTS                           | 3750c886 | 2    | R=100, Q                   | 2026-10-21 21:18:50 | false          | true            | true         | true              | false       | true                |
  | Test_MTS                           | 3750c886 | 3    | Base-stock S=250k          | 2026-10-20 22:25:03 | false          | true            | true         | true              | false       | true                |
  | Test_MTS                           | 3750c886 | 4    | Base-stock S=250k          | 2026-10-20 22:22:46 | false          | true            | true         | true              | false       | true                |
  | Test_MTS                           | 3750c886 | 5    | T=4, S                     | 2026-10-14 13:26:09 | false          | true            | true         | true              | false       | true                |
  | Test_MTS                           | 3750c886 | 6    | T=8, S                     | 2026-10-13 21:36:13 | false          | true            | true         | true              | false       | true                |
  | Test_MTS                           | 3750c886 | 7    | T=8, S                     | 2026-10-13 20:45:06 | false          | true            | true         | true              | false       | true                |
  | Test_MTS                           | 3750c886 | 8    | Base-stock reduce S        | 2026-10-13 18:09:38 | false          | true            | true         | true              | false       | true                |
  | Test_MTS                           | 3750c886 | 9    | Base stock                 | 2026-10-13 17:42:48 | false          | true            | true         | true              | false       | true                |
  | Test_MTS                           | 3750c886 | 10   | Min, Max with new Cap      | 2026-10-12 11:30:48 | false          | true            | true         | true              | false       | true                |
  | Test_MTS                           | 3750c886 | 11   | Min, max                   | 2026-10-12 11:06:10 | false          | true            | true         | true              | false       | true                |
  | Test_MTS                           | 3750c886 | 12   | Validated model            | 2026-10-03 22:56:20 | false          | true            | true         | true              | false       | true                |
  | Test_Simulation                    | 50141cd1 | 1    | T=4, S, new cap            | 2026-10-20 21:00:37 | true           | true            | true         | true              | false       | true                |
  | Test_Simulation                    | 50141cd1 | 2    | T, S T=4                   | 2026-10-20 20:52:41 | false          | true            | true         | true              | false       | true                |
  | Test_Simulation                    | 50141cd1 | 3    | T, S T=10                  | 2026-10-20 20:49:26 | false          | true            | true         | true              | false       | true                |
  | Test_Simulation                    | 50141cd1 | 4    | Base-stock S=480k          | 2026-10-20 14:34:47 | false          | true            | true         | true              | false       | true                |
  | Test_Simulation                    | 50141cd1 | 5    | Base stock                 | 2026-10-20 13:51:15 | false          | true            | true         | true              | false       | true                |
  | Test_Simulation                    | 50141cd1 | 6    | Min-Max policy             | 2026-10-20 13:33:20 | false          | true            | true         | true              | false       | true                |
  | Test_Simulation                    | 50141cd1 | 7    | T, S with T=10             | 2026-10-12 01:00:38 | false          | true            | true         | true              | false       | true                |
  | Test_Simulation                    | 50141cd1 | 8    | T, S new cap S2            | 2026-10-12 00:58:11 | false          | true            | true         | true              | false       | true                |
  | Test_Simulation                    | 50141cd1 | 9    | Test T, S new              | 2026-10-12 00:51:00 | false          | true            | true         | true              | false       | true                |
  | Test_Simulation                    | 50141cd1 | 10   | New T, S                   | 2026-10-12 00:48:20 | false          | true            | true         | true              | false       | true                |
  | Test_Simulation                    | 50141cd1 | 11   | T, S                       | 2026-10-12 00:40:42 | false          | true            | true         | true              | false       | true                |
  | Test_Simulation                    | 50141cd1 | 12   | R, Q                       | 2026-10-12 00:29:21 | false          | true            | true         | true              | false       | true                |
  | Test_Simulation                    | 50141cd1 | 13   | Min-max policy             | 2026-10-11 23:25:58 | false          | true            | true         | true              | false       | true                |
  | Test_Simulation                    | 50141cd1 | 14   | Validated model 2026-09-24 | 2026-09-24 13:47:36 | false          | true            | true         | true              | false       | true                |
**(2) policy versions saved after the newest model** (a saved version moves `current_policy_hash` only if the live policies changed):
  | project  | versions_after_newest_model | newest_version_at   |
  |----------|-----------------------------|---------------------|
  | 22bf0ca7 | 1                           | 2026-10-15 17:20:00 |
  | 3750c886 | 0                           |                     |
  | 50141cd1 | 0                           |                     |
  | 6d721b5d | 0                           |                     |
  | 71d40a72 | 1                           | 2026-11-16 23:54:59 |
  | ebbdec67 | 0                           |                     |

### D278 — account role vs the active organization's role, every organization
<!-- at 2026-12-23T17:17:22.615Z -->

**(1) account admins left at organization `member` (what `admin_list_account_role_gaps` lists; empty is clean):**
  (no rows)
**(2) non-admin accounts holding an organization `admin` row — they manage the organization's API keys (a demotion before D278 left these; an explicit `admin_set_user_org_role` also makes them):**
  | organization           | account_role | accounts |
  |------------------------|--------------|----------|
  | ACCURATE-AA            | user         | 1        |
  | SuReSuite-default-2026 | user         | 1        |
**(3) totals:**
  | admin_at_member | non_admin_at_admin | account_admins | accounts_with_an_active_membership |
  |-----------------|--------------------|----------------|------------------------------------|
  | 0               | 2                  | 0              | 28                                 |

### TRON v2 readiness — Project TRON - version 2 (§16 · D314)
<!-- at 2026-12-23T17:17:26.935Z -->

**(1) projects named like TRON (the probe reads the exact name `Project TRON - version 2`):**
  | id                                   | name                     | organization  | plant_name | bom_level | completed | created_at                    |
  |--------------------------------------|--------------------------|---------------|------------|-----------|-----------|-------------------------------|
  | ebbdec67-4cf7-4df9-974a-0fdcbed63b08 | Project TRON - version 2 | ACCURATE-TRON | TRON       | single    | false     | 2026-10-27 15:59:08.150717+00 |
**(2) rows per table** — expected 61 / 560 / 17 / 1 / 599 / 635 / 17 from the seven CSVs:
  | tbl                          | n    |
  |------------------------------|------|
  | suppliers                    | 61   |
  | materials                    | 560  |
  | products                     | 17   |
  | customers                    | 0    |
  | bom_single_level             | 599  |
  | inbound_logistics            | 635  |
  | outbound_logistics           | 17   |
  | supply_chain_data            | 1251 |
  | supply_chain_data_multi_tier | 1251 |
  | node_list                    | 639  |
**(3) `node_list.echelon`** — a NULL is a node the refresh never typed:
  | echelon  | nodes |
  |----------|-------|
  | material | 560   |
  | supplier | 61    |
  | product  | 17    |
  | customer | 1     |
**(4) cross-table consistency** — every value should be 0:
  | bom_material_not_in_master | lane_supplier_not_in_master | bom_material_with_no_supplier | outbound_product_not_in_master |
  |----------------------------|-----------------------------|-------------------------------|--------------------------------|
  | 0                          | 0                           | 0                             | 0                              |
**(5) `policy_defaults`** — the study's baseline is min_max · coverage 8 weeks · safety stock 0 days · backorder off · single sourcing · recovery off:
  | fulfillment_strategy | inventory                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | fulfillment                                                                                                                                                                                                                                                                                                              | sourcing                                                                                                                                                                                                                                                                                                                                                                                                                        | recovery                                                                                                                                                                                    | updated_at                    |
  |----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------|
  | make_to_stock        | {"moq": 0, "type": "min_max", "basis": "days_of_supply", "rotation": "FIFO", "abc_class": "B", "max_stock": 500, "min_stock": 0, "order_up_to": 200, "ordering_cost": 100, "reorder_point": 50, "coverage_weeks": 8, "rop_q_quantity": 0, "fg_safety_stock": "none", "shelf_life_days": 0, "holding_cost_pct": 0.2, "safety_stock_days": 0, "review_period_days": 1, "safety_stock_method": "fixed_days", "fg_safety_stock_days": 2, "service_level_target": 0.95, "stockout_cost_per_unit": 5, "fg_service_level_target": 0.95} | {"price": 0, "allocation": "priority", "sourcing_firm": "", "primary_source": false, "tier_overrides": {}, "backorder_allowed": false, "max_backorder_days": 14, "service_level_beta": 0.98, "service_level_alpha": 0.95, "backorder_cost_per_day": 2, "lost_sales_cost_per_unit": 20, "order_batching_window_hours": 0} | {"ratios": {}, "strategy": "single", "supply_share": 0, "contract_type": "contract", "material_price": 0, "primary_source": false, "backup_supplier": "", "min_reliability": 0.85, "failover_trigger": "stockout", "primary_supplier": "", "tertiary_supplier": "", "order_consolidation": "none", "failover_cooldown_days": 7, "failover_threshold_pct": 20, "supplier_capacity_per_day": 0, "max_lead_time_variance_days": 3} | {"enabled": true, "cost_cap": 25000, "response": [], "trigger_geography": "", "detection_lag_days": 1, "recovery_target_days": 21, "trigger_duration_days": 2, "trigger_magnitude_pct": 25} | 2026-10-27 17:05:27.278819+00 |
**(6) what the stress battery needs** — it runs on the project's ACTIVE Validated Model:
  | kind            | name                     | status                 | created_at                    |
  |-----------------|--------------------------|------------------------|-------------------------------|
  | policy_version  | 20261027                 |                        | 2026-10-27 16:27:07.253843+00 |
  | policy_version  | 20261027-2               |                        | 2026-10-27 17:01:08.258978+00 |
  | scenario        | Policy validation (auto) | validation_baseline    | 2026-10-27 16:27:07.428996+00 |
  | scenario        | S67-disruption-4wks      | experiment             | 2026-10-28 09:31:28.145869+00 |
  | scenario        | S67-disruption-6wks      | experiment             | 2026-10-28 09:33:19.835297+00 |
  | scenario        | demo-28-S3-dis-3wks      | experiment             | 2026-10-28 10:46:04.453267+00 |
  | validated_model | Validated model v1       | active · validated     | 2026-10-27 16:28:21.401177+00 |
  | validated_model | Validated model v2       | superseded · validated | 2026-10-27 17:02:51.987916+00 |
  | validated_model | Validated model v3       | active · validated     | 2026-10-28 09:27:32.596072+00 |
**(6b) each Validated Model's policy version** — the study's baseline is safety stock 0 days, min_max, coverage 8, backorder false, no recovery response:
  | model              | status     | verdict   | validated_at                  | policy_version | policy_hash                                                      | snapshot_keys                                          | safety_stock_days | inventory_type | coverage_weeks | backorder_allowed | recovery_response |
  |--------------------|------------|-----------|-------------------------------|----------------|------------------------------------------------------------------|--------------------------------------------------------|-------------------|----------------|----------------|-------------------|-------------------|
  | Validated model v1 | active     | validated | 2026-10-27 16:28:21.401177+00 | 20261027       | 34bc33a64110828635cdcc2ad6d2766977cf5338385d16de26b900b60460a540 | defaults,overrides,schema_version,fulfillment_strategy | 7                 | min_max        | 8              | true              | []                |
  | Validated model v2 | superseded | validated | 2026-10-27 17:02:51.987916+00 | 20261027-2     | 616a61e6cd34190125cdb087407038136905eed2b6ddfa8f69cbdc41bce7dd62 | defaults,overrides,schema_version,fulfillment_strategy | 0                 | min_max        | 8              | false             | []                |
  | Validated model v3 | active     | validated | 2026-10-28 09:27:32.596072+00 | 20261027-2     | 616a61e6cd34190125cdb087407038136905eed2b6ddfa8f69cbdc41bce7dd62 | defaults,overrides,schema_version,fulfillment_strategy | 0                 | min_max        | 8              | false             | []                |
**(7) `ingest_runs`** — the inbound run that timed out is the one left `staged`:
  | target             | status  | runs | latest                        |
  |--------------------|---------|------|-------------------------------|
  | bom_single_level   | applied | 1    | 2026-10-27 16:00:03.663412+00 |
  | inbound_logistics  | applied | 1    | 2026-10-27 16:23:32.664108+00 |
  | inbound_logistics  | staged  | 1    | 2026-10-27 15:59:22.123134+00 |
  | outbound_logistics | applied | 1    | 2026-10-27 15:59:46.926131+00 |

### Schema probe — production vs. the migrations (D32, D43)
<!-- at 2026-12-23T17:17:39.378Z -->

- migrations create **95 tables** and **8 views**; production's `public` schema holds **103 relations**.
- **created by a migration, ABSENT from production: 0 tables, 0 views**
- **present in production, created by NO migration: 0**

### D38 — every view runs as its caller, or is the declared exception
<!-- at 2026-12-23T17:17:40.892Z -->

- production's `public` schema holds **8 views**.
  | view                             | runs_as | states_own_rule |
  |----------------------------------|---------|-----------------|
  | admin_audit_logs                 | caller  | —               |
  | admin_org_file_usage             | caller  | —               |
  | sc_edges                         | caller  | —               |
  | sc_nodes                         | caller  | —               |
  | simulation_result_scenarios      | caller  | —               |
  | simulation_results_with_settings | caller  | —               |
  | surrogate_training_runs          | caller  | —               |
  | v_admin_user_usage               | OWNER   | yes             |
- `v_admin_user_usage` runs as its owner AND states its own rule — the declared exception is intact in production.

### D30 — which of the two duplicate-policy migrations ran
<!-- at 2026-12-23T17:17:42.239Z -->

  | trigger_name                            | on_table                       |
  |-----------------------------------------|--------------------------------|
  | simulation_cache_defaults               | simulation_cache               |
  | simulation_job_timing_trigger           | simulation_jobs                |
  | simulation_jobs_defaults                | simulation_jobs                |
  | simulation_performance_metrics_defaults | simulation_performance_metrics |
- from `20250913085427`: **4 of 4**; from `20250914113723`: **0 of 4**.
- **SETTLED: `20250913085427` ran to completion and `20250914113723` ABORTED at its first duplicate `CREATE POLICY` (42710).** Everything after statement 155 of the later file — two functions and four triggers — never reached production. What the tables have is the EARLIER file's set.
  | function_name                  |
  |--------------------------------|
  | cleanup_simulation_cache       |
  | set_simulation_tables_defaults |
  | update_simulation_job_timing   |

**D44 · what the unseed actually did**, read back from the audit row rather than from a NOTICE the `db push` log discards:
  | created_at                    | action    | target_type      | rows_carrying_zero | distinct_targets | keys_removed | rows_deleted_empty | rows_still_zero | actor_known |
  |-------------------------------|-----------|------------------|--------------------|------------------|--------------|--------------------|-----------------|-------------|
  | 2026-09-16 06:34:12.104994+00 | remediate | policy_overrides | 477                | 477              | 477          | 0                  | 0               | false       |
- `rows_deleted_empty = 0` is the number that judges the SHAPE of the fix: every row it did NOT delete is a row a row-level `DELETE` would have taken, along with whatever else its patch held.

**D45 · the data plane, in production** — 18 rows and all of them `admin` was the measurement that opened D45:
  | plane  | rows  | first_row                     |
  |--------|-------|-------------------------------|
  | access | 200   | 2026-09-29 16:21:44.636098+00 |
  | admin  | 399   | 2026-07-11 18:11:02.13357+00  |
  | data   | 66115 | 2026-09-16 06:34:12.104994+00 |
- No policy name is duplicated. WP 2.1's drop-and-recreate left one of each, which is the END STATE D30 says was already deterministic.

### D29 — `organizations.name` collisions (the dual read's text branch)
<!-- at 2026-12-23T17:17:51.823Z -->

- **0** normalized organization names are held by more than one organization.
- No collision today. D29 is latent, not live — nothing prevents the next one (`name` has no unique constraint).
- organizations: **12**

**D29 · the one project the text branch is load-bearing for.** Removing the branch is gated on this row:
  (no rows)
- Each row's org text matches EXACTLY ONE organization, so the backfill's own ambiguity rule resolves it. The branch can go once it is applied.
  | id                                   | name                   | slug                | status |
  |--------------------------------------|------------------------|---------------------|--------|
  | b1aacf37-de4b-41b9-b305-6f0745412eab | ACCURATE-AA            | accurate-aa         | active |
  | 255412d4-8d2c-40eb-826f-8e5328fe078c | ACCURATE-AU            | accurate-au         | active |
  | ecd7f66b-381d-4e0f-a686-15bbfd310d43 | ACCURATE-Aumovio       | accurate-aumovio    | active |
  | 710b06f2-90f4-48e6-9995-1373344a9c0c | ACCURATE-DeltaDAO      | accurate-deltadao   | active |
  | 55ab2ce2-fc7c-4afd-9dd9-642763206259 | ACCURATE-ES            | accurate-es         | active |
  | 0daafcb5-4b28-4dca-9572-8165652f7d09 | ACCURATE-Fraunhofer    | accurate-fraunhofer | active |
  | d2494535-2fb6-4e00-a92b-808183176b26 | ACCURATE-IMT           | accurate-imt        | active |
  | 8e2d94ed-d7c9-430a-a807-ad706478192e | ACCURATE-Simavi        | accurate-simavi     | active |
  | 594be6f1-5fb9-45c7-b214-b9766ccc1a03 | ACCURATE-TRON          | accurate-tron       | active |
  | d13d5690-4c7b-4730-9285-942b868fffb6 | GUEST                  | guest               | active |
  | 3df2ed87-cb1c-48fc-9901-8ec513bbe3db | HWR                    | hwr                 | active |
  | 35cae3ee-63cb-4fc9-8d1f-939720b28fd1 | SuReSuite-default-2026 | company1            | active |

**D29 · who would lose access if the text branch were removed.** The branch can only admit a reader whose own org TEXT matches a project's:
  | users_with_default_org_text | active | users_with_blank_org_text |
  |-----------------------------|--------|---------------------------|
  | 0                           | 0      | 0                         |
- Nobody carries the `default_org` text, so the NULL-org project is reachable by no ordinary user today. Removing the branch revokes nothing.

### The four decisions §15 gates (§16 PHASE BOUNDARY, condition 2)
<!-- at 2026-12-23T17:17:59.409Z -->

**1 · The org backfill's real coverage** — WP 2.1's unverifiable exit check.
  | projects | projects_org_null | projects_org_text_blank | approved_users | users_org_null |
  |----------|-------------------|-------------------------|----------------|----------------|
  | 10       | 0                 | 0                       | 28             | 0              |

**2 · Projects whose `modeler_id` resolves to no `approved_users` row** — WP 2.2's owner backfill.
  | projects_with_modeler | modeler_without_account |
  |-----------------------|-------------------------|
  | 10                    | 0                       |

**3 · Production's audit rows against WP 2.3's new `plane` CHECK.**
  | plane  | rows  |
  |--------|-------|
  | data   | 66115 |
  | admin  | 399   |
  | access | 200   |
- Every row's `plane` is inside `(admin, data, access)`. The generalization migrated cleanly.

### WP 3.1 — the ingestion tables, after the rename
<!-- at 2026-12-23T17:18:03.856Z -->

  | runs | runs_connector | runs_without_link | runs_without_project | staged_products | staged_bom_versions | staged_bom_lines | landed_files | links |
  |------|----------------|-------------------|----------------------|-----------------|---------------------|------------------|--------------|-------|
  | 57   | 0              | 57                | 0                    | 0               | 0                   | 0                | 57           | 0     |

### WP 3.2 — the CSV landing, and whether it has ever run
<!-- at 2026-12-23T17:18:05.421Z -->

  | csv_runs | csv_runs_applied | staged_rows | staged_rows_rejected | csv_files | landing_audit_rows |
  |----------|------------------|-------------|----------------------|-----------|--------------------|
  | 57       | 32               | 25620       | 0                    | 57        | 63                 |
- **57 landed CSV file(s) but 63 landing audit row(s)** — they are written in the same transaction, so a difference means something writes `ingest_files` outside `ingest_land_file`. That is invariant `audit-actor` failing, not a counting quirk.

### WP 3.4 — provenance on tier 2, and what `diff_state` actually holds
<!-- at 2026-12-23T17:18:07.207Z -->

  | tbl                | total | with_run | with_row |
  |--------------------|-------|----------|----------|
  | bom_multi_level    | 10525 | 396      | 396      |
  | bom_single_level   | 2807  | 603      | 603      |
  | inbound_logistics  | 7787  | 948      | 948      |
  | materials          | 4933  | 0        | 0        |
  | outbound_logistics | 396   | 20       | 20       |
  | products           | 229   | 0        | 0        |
  | suppliers          | 1713  | 0        | 0        |
- **1967 of 28390 canonical rows trace to a source line.** A NULL means the provenance is UNKNOWN, never that there was none: both columns are `ON DELETE SET NULL`, and every row predating the CSV landing path carries neither because the files were never stored. Nothing can backfill it.
  | diff_state | rows  |
  |------------|-------|
  | new        | 25217 |
  | unchanged  | 402   |
  | changed    | 1     |
  | id                                   | source_kind | status  | staged | rows_new | rows_changed | rows_unchanged | rows_superseded | rows_held | rows_removed |
  |--------------------------------------|-------------|---------|--------|----------|--------------|----------------|-----------------|-----------|--------------|
  | c905e1f1-a345-4772-ab36-ebfa3ced55bd | csv         | staged  | 22     | 22       | 0            | 0              | 0               | 0         | 0            |
  | 860c3578-e5d4-410e-8119-fe6bec0993ac | csv         | applied | 22     | 22       | 0            | 0              | 0               | 0         | 0            |
  | d6f0b16f-ba68-4934-a1ef-1d5a82ce0909 | csv         | staged  | 44     | 44       | 0            | 0              | 0               | 0         | 0            |
  | d05884d8-62dd-42d2-b79f-5a1ebba59381 | csv         | applied | 44     | 44       | 0            | 0              | 0               | 0         | 0            |
  | 8b18ac44-8445-44b3-904f-5981043b941b | csv         | staged  | 88     | 88       | 0            | 0              | 0               | 0         | 0            |
  | de48b7e7-7445-42f9-a943-e8b9f7a10104 | csv         | applied | 44     | 44       | 0            | 0              | 0               | 0         | 0            |
  | 06c3ce30-de20-4591-953a-b25ce3ef80bb | csv         | applied | 43     | 43       | 0            | 0              | 0               | 0         | 0            |
  | a10873ba-d67c-4d41-be25-f05442964736 | csv         | staged  | 87     | 87       | 0            | 0              | 0               | 0         | 0            |
  | 777d7d76-b585-4f02-8680-d9dd4ecc8a5c | csv         | staged  | 175    | 175      | 0            | 0              | 0               | 0         | 0            |
  | c3f65e21-1c8e-417a-8302-cb6ceac8646c | csv         | staged  | 350    | 350      | 0            | 0              | 0               | 0         | 0            |
  | 5a042aef-12ab-4805-8c19-5aedb916f1f2 | csv         | applied | 350    | 350      | 0            | 0              | 0               | 0         | 0            |
  | edf6ed05-f812-4eb8-a6c4-57bbd4b87547 | csv         | staged  | 700    | 700      | 0            | 0              | 0               | 0         | 0            |
  | 434d57ce-3b4b-4da1-bbd4-6988d944af88 | csv         | applied | 95     | 95       | 0            | 0              | 0               | 0         | 0            |
  | 3fcbcbe1-bbae-4690-8697-395b45245cb3 | csv         | applied | 108    | 108      | 0            | 0              | 0               | 0         | 0            |
  | c2600446-3c63-43dc-91c6-a39b3ddaaf6a | csv         | staged  | 203    | 203      | 0            | 0              | 0               | 0         | 0            |
  | 66e4a387-510f-43ba-9362-62ae24371e7b | csv         | applied | 308    | 308      | 0            | 0              | 0               | 0         | 0            |
  | e17ccbcc-1dcc-456d-933d-fb10f6c3f570 | csv         | staged  | 511    | 511      | 0            | 0              | 0               | 0         | 0            |
  | 3bd94cb6-5051-4aa4-b368-0e19314cc90c | csv         | applied | 728    | 728      | 0            | 0              | 0               | 0         | 0            |
  | 2c472d4a-02cc-4f70-965b-94d8f49da164 | csv         | applied | 710    | 710      | 0            | 0              | 0               | 0         | 0            |
  | 32402e36-ede2-4ffa-a762-a61ba1cfb6f4 | csv         | applied | 710    | 710      | 0            | 0              | 0               | 0         | 0            |
  | 23b52f27-b400-495f-9e9c-357a95f84dc3 | csv         | applied | 728    | 728      | 0            | 0              | 0               | 0         | 0            |
  | 3b69a86b-5a92-4d47-925e-27bca0227ac2 | csv         | applied | 747    | 747      | 0            | 0              | 0               | 0         | 0            |
  | ce657826-a98e-4df5-a622-c707dc3adf52 | csv         | applied | 734    | 734      | 0            | 0              | 0               | 0         | 0            |
  | d7a11e32-1dca-4c3f-b4d0-40e5b847c166 | csv         | staged  | 50     | 50       | 0            | 0              | 0               | 0         | 0            |
  | 1c5f5325-6226-4c46-8716-eaf6547d6b20 | csv         | staged  | 106    | 106      | 0            | 0              | 0               | 0         | 0            |
- Every run's five counts partition its staged rows exactly.
  | projects | projects_with_no_member | modeler_not_a_member | memberships |
  |----------|-------------------------|----------------------|-------------|
  | 10       | 0                       | 0                    | 35          |
- Every project's modeler is a member of it. The role gate resolves for the person who created the project, which is the precondition WP 3.4's exit check stands on.

### WP 6.5 (a) — the landing switch: precondition, bucket, baseline, exit
<!-- at 2026-12-23T17:18:14.576Z -->

**(1) D156 — which table each landing actor column keys to:**
  | table_name   | columns              | constraint_name                    | references_table      | on_delete |
  |--------------|----------------------|------------------------------------|-----------------------|-----------|
  | ingest_files | uploaded_by          | ingest_files_uploaded_by_fkey      | public.approved_users | SET NULL  |
  | ingest_runs  | applied_by_user_id   | ingest_runs_applied_by_user_fkey   | public.approved_users | SET NULL  |
  | ingest_runs  | triggered_by_user_id | ingest_runs_triggered_by_user_fkey | public.approved_users | SET NULL  |
- **MET.** All three actor columns key to `public.approved_users`, none to `auth.users`, so a real uploader satisfies the landing's non-NULL actor AND its foreign key.

**(2) the storage bucket `ingest-file` writes to:**
  | id     | public | objects |
  |--------|--------|---------|
  | ingest | false  | 63      |
- Present and private.

**(3) the baseline — every project, every landable table** (`rows / with ingest_run_id / with source_row_id`):
  | tbl                | project                                                         | rows | with_run | with_row |
  |--------------------|-----------------------------------------------------------------|------|----------|----------|
  | bom_multi_level    | Demo — Control Unit Supply Network · 71d40a72                   | 13   | 0        | 0        |
  | bom_multi_level    | Demo — Large Network (100 products, 1 000 suppliers) · ec22cdcd | 4868 | 0        | 0        |
  | bom_multi_level    | Demo — Large Network (100 products, 500 suppliers) · 6c594fe2   | 4852 | 0        | 0        |
  | bom_multi_level    | Project AA - ver3 · 8724f960                                    | 396  | 0        | 0        |
  | bom_multi_level    | Project AA - version 3 · 22bf0ca7                               | 396  | 396      | 396      |
  | bom_single_level   | Aumovio · 6d721b5d                                              | 2202 | 0        | 0        |
  | bom_single_level   | Example — 1P/2M/3S · 16a68569                                   | 2    | 0        | 0        |
  | bom_single_level   | Project TRON - version 2 · ebbdec67                             | 599  | 599      | 599      |
  | bom_single_level   | Test_MTS · 3750c886                                             | 2    | 2        | 2        |
  | bom_single_level   | Test_Simulation · 50141cd1                                      | 2    | 2        | 2        |
  | customers          | Aumovio · 6d721b5d                                              | 1    | 0        | 0        |
  | customers          | Example — 1P/2M/3S · 16a68569                                   | 1    | 0        | 0        |
  | customers          | Project AA - ver3 · 8724f960                                    | 1    | 0        | 0        |
  | inbound_logistics  | Aumovio · 6d721b5d                                              | 367  | 0        | 0        |
  | inbound_logistics  | Demo — Control Unit Supply Network · 71d40a72                   | 11   | 0        | 0        |
  | inbound_logistics  | Demo — Large Network (100 products, 1 000 suppliers) · ec22cdcd | 3054 | 0        | 0        |
  | inbound_logistics  | Demo — Large Network (100 products, 500 suppliers) · 6c594fe2   | 3067 | 0        | 0        |
  | inbound_logistics  | Example — 1P/2M/3S · 16a68569                                   | 3    | 0        | 0        |
  | inbound_logistics  | Project AA - ver3 · 8724f960                                    | 321  | 0        | 0        |
  | inbound_logistics  | Project AA - version 3 · 22bf0ca7                               | 321  | 305      | 305      |
  | inbound_logistics  | Project TRON - version 2 · ebbdec67                             | 635  | 635      | 635      |
  | inbound_logistics  | Test_MTS · 3750c886                                             | 4    | 4        | 4        |
  | inbound_logistics  | Test_Simulation · 50141cd1                                      | 4    | 4        | 4        |
  | materials          | Aumovio · 6d721b5d                                              | 367  | 0        | 0        |
  | materials          | Demo — Control Unit Supply Network · 71d40a72                   | 10   | 0        | 0        |
  | materials          | Demo — Large Network (100 products, 1 000 suppliers) · ec22cdcd | 1800 | 0        | 0        |
  | materials          | Demo — Large Network (100 products, 500 suppliers) · 6c594fe2   | 1800 | 0        | 0        |
  | materials          | Example — 1P/2M/3S · 16a68569                                   | 2    | 0        | 0        |
  | materials          | Project AA - ver3 · 8724f960                                    | 195  | 0        | 0        |
  | materials          | Project AA - version 3 · 22bf0ca7                               | 195  | 0        | 0        |
  | materials          | Project TRON - version 2 · ebbdec67                             | 560  | 0        | 0        |
  | materials          | Test_MTS · 3750c886                                             | 2    | 0        | 0        |
  | materials          | Test_Simulation · 50141cd1                                      | 2    | 0        | 0        |
  | network_edges      | Aumovio · 6d721b5d                                              | 958  | —        | —        |
  | network_edges      | Demo — Control Unit Supply Network · 71d40a72                   | 45   | —        | —        |
  | network_edges      | Demo — Large Network (100 products, 1 000 suppliers) · ec22cdcd | 5207 | —        | —        |
  | network_edges      | Demo — Large Network (100 products, 500 suppliers) · 6c594fe2   | 2595 | —        | —        |
  | network_edges      | Project AA - ver3 · 8724f960                                    | 2129 | —        | —        |
  | network_edges      | Project AA - version 3 · 22bf0ca7                               | 2129 | —        | —        |
  | network_nodes      | Aumovio · 6d721b5d                                              | 810  | —        | —        |
  | network_nodes      | Demo — Control Unit Supply Network · 71d40a72                   | 41   | —        | —        |
  | network_nodes      | Demo — Large Network (100 products, 1 000 suppliers) · ec22cdcd | 3101 | —        | —        |
  | network_nodes      | Demo — Large Network (100 products, 500 suppliers) · 6c594fe2   | 1551 | —        | —        |
  | network_nodes      | Project AA - ver3 · 8724f960                                    | 1385 | —        | —        |
  | network_nodes      | Project AA - version 3 · 22bf0ca7                               | 1385 | —        | —        |
  | node_list          | Aumovio · 6d721b5d                                              | 439  | —        | —        |
  | node_list          | Demo — Control Unit Supply Network · 71d40a72                   | 27   | —        | —        |
  | node_list          | Demo — Large Network (100 products, 1 000 suppliers) · ec22cdcd | 3826 | —        | —        |
  | node_list          | Demo — Large Network (100 products, 500 suppliers) · 6c594fe2   | 3319 | —        | —        |
  | node_list          | Example — 1P/2M/3S · 16a68569                                   | 7    | —        | —        |
  | node_list          | Project AA - ver3 · 8724f960                                    | 294  | —        | —        |
  | node_list          | Project AA - version 3 · 22bf0ca7                               | 295  | —        | —        |
  | node_list          | Project TRON - version 2 · ebbdec67                             | 639  | —        | —        |
  | node_list          | Test_MTS · 3750c886                                             | 8    | —        | —        |
  | node_list          | Test_Simulation · 50141cd1                                      | 8    | —        | —        |
  | outbound_logistics | Aumovio · 6d721b5d                                              | 6    | 0        | 0        |
  | outbound_logistics | Demo — Control Unit Supply Network · 71d40a72                   | 2    | 0        | 0        |
  | outbound_logistics | Demo — Large Network (100 products, 1 000 suppliers) · ec22cdcd | 192  | 0        | 0        |
  | outbound_logistics | Demo — Large Network (100 products, 500 suppliers) · 6c594fe2   | 174  | 0        | 0        |
  | outbound_logistics | Example — 1P/2M/3S · 16a68569                                   | 1    | 0        | 0        |
  | outbound_logistics | Project AA - ver3 · 8724f960                                    | 1    | 0        | 0        |
  | outbound_logistics | Project AA - version 3 · 22bf0ca7                               | 1    | 1        | 1        |
  | outbound_logistics | Project TRON - version 2 · ebbdec67                             | 17   | 17       | 17       |
  | outbound_logistics | Test_MTS · 3750c886                                             | 1    | 1        | 1        |
  | outbound_logistics | Test_Simulation · 50141cd1                                      | 1    | 1        | 1        |
  | products           | Aumovio · 6d721b5d                                              | 6    | 0        | 0        |
  | products           | Demo — Control Unit Supply Network · 71d40a72                   | 1    | 0        | 0        |
  | products           | Demo — Large Network (100 products, 1 000 suppliers) · ec22cdcd | 100  | 0        | 0        |
  | products           | Demo — Large Network (100 products, 500 suppliers) · 6c594fe2   | 100  | 0        | 0        |
  | products           | Example — 1P/2M/3S · 16a68569                                   | 1    | 0        | 0        |
  | products           | Project AA - ver3 · 8724f960                                    | 1    | 0        | 0        |
  | products           | Project AA - version 3 · 22bf0ca7                               | 1    | 0        | 0        |
  | products           | Project TRON - version 2 · ebbdec67                             | 17   | 0        | 0        |
  | products           | Test_MTS · 3750c886                                             | 1    | 0        | 0        |
  | products           | Test_Simulation · 50141cd1                                      | 1    | 0        | 0        |
  | suppliers          | Aumovio · 6d721b5d                                              | 65   | 0        | 0        |
  | suppliers          | Demo — Control Unit Supply Network · 71d40a72                   | 11   | 0        | 0        |
  | suppliers          | Demo — Large Network (100 products, 1 000 suppliers) · ec22cdcd | 1000 | 0        | 0        |
  | suppliers          | Demo — Large Network (100 products, 500 suppliers) · 6c594fe2   | 500  | 0        | 0        |
  | suppliers          | Example — 1P/2M/3S · 16a68569                                   | 3    | 0        | 0        |
  | suppliers          | Project AA - ver3 · 8724f960                                    | 32   | 0        | 0        |
  | suppliers          | Project AA - version 3 · 22bf0ca7                               | 33   | 0        | 0        |
  | suppliers          | Project TRON - version 2 · ebbdec67                             | 61   | 0        | 0        |
  | suppliers          | Test_MTS · 3750c886                                             | 4    | 0        | 0        |
  | suppliers          | Test_Simulation · 50141cd1                                      | 4    | 0        | 0        |

Totals (the line the after-read is compared against — a table whose `rows` falls lost data):
  | tbl                     | projects | rows  | with_run | with_row |
  |-------------------------|----------|-------|----------|----------|
  | inbound_logistics       | 10       | 7787  | 948      | 948      |
  | outbound_logistics      | 10       | 396   | 20       | 20       |
  | bom_single_level        | 5        | 2807  | 603      | 603      |
  | bom_multi_level         | 5        | 10525 | 396      | 396      |
  | materials               | 10       | 4933  | 0        | 0        |
  | products                | 10       | 229   | 0        | 0        |
  | suppliers               | 10       | 1713  | 0        | 0        |
  | customers               | 3        | 3     | 0        | 0        |
  | tier2_suppliers         | 0        | 0     | 0        | 0        |
  | tier3_suppliers         | 0        | 0     | 0        | 0        |
  | multi_tier_supply_chain | 0        | 0     | 0        | 0        |
  | node_list               | 10       | 8862  | 0        | 0        |
  | network_nodes           | 6        | 8273  | 0        | 0        |
  | network_edges           | 6        | 13063 | 0        | 0        |

**(3) the ingestion tables, per project:**
  | project_id | project                                              | ingest_runs | csv_runs | applied_runs | ingest_files | ingest_staged_rows |
  |------------|------------------------------------------------------|-------------|----------|--------------|--------------|--------------------|
  | 8724f960   | Project AA - ver3                                    | 0           | 0        | 0            | 0            | 0                  |
  | 16a68569   | Example — 1P/2M/3S                                   | 0           | 0        | 0            | 0            | 0                  |
  | 6d721b5d   | Aumovio                                              | 0           | 0        | 0            | 0            | 0                  |
  | 50141cd1   | Test_Simulation                                      | 10          | 10       | 3            | 10           | 23                 |
  | 3750c886   | Test_MTS                                             | 3           | 3        | 3            | 3            | 7                  |
  | 22bf0ca7   | Project AA - version 3                               | 4           | 4        | 4            | 4            | 1147               |
  | ebbdec67   | Project TRON - version 2                             | 4           | 4        | 3            | 4            | 1886               |
  | 71d40a72   | Demo — Control Unit Supply Network                   | 0           | 0        | 0            | 0            | 0                  |
  | ec22cdcd   | Demo — Large Network (100 products, 1 000 suppliers) | 36          | 36       | 19           | 36           | 22557              |
  | 6c594fe2   | Demo — Large Network (100 products, 500 suppliers)   | 0           | 0        | 0            | 0            | 0                  |
- **5 project(s)** hold both a landed file and staged rows — the first half of WP 6.5 (a)'s exit.
  | ingest_runs_total | ingest_files_total | ingest_staged_rows_total | landing_audit_rows |
  |-------------------|--------------------|--------------------------|--------------------|
  | 57                | 57                 | 25620                    | 63                 |

**(4) the exit — one tier-2 row per table, resolved through `ingest_value_chain`:**
  | tbl                | traced_rows | has_provenance | source_kind | original_filename       | source_row_number | uploaded_by_name | promoted_at                   | run_status |
  |--------------------|-------------|----------------|-------------|-------------------------|-------------------|------------------|-------------------------------|------------|
  | bom_multi_level    | 396         | true           | csv         | bom_multi_level.csv     | 82                |                  | 2026-10-09 08:44:45.099603+00 | applied    |
  | bom_single_level   | 603         | true           | csv         | 5-bom_single_level.csv  | 185               |                  | 2026-10-27 16:00:12.055838+00 | applied    |
  | inbound_logistics  | 948         | true           | csv         | 6-inbound_logistic.csv  | 363               |                  | 2026-10-27 16:23:35.776427+00 | applied    |
  | outbound_logistics | 20          | true           | csv         | 7-outbound_logistic.csv | 9                 |                  | 2026-10-27 15:59:51.609048+00 | applied    |
- **MET for 4 table(s)**: a tier-2 row names its source file and line through the function the review screen calls.

**(4b) every applied run, and how many of its staged rows a tier-2 row still names:**
  | run      | project                                              | target_table       | status  | applied_at                    | staged | in_tier2 | held |
  |----------|------------------------------------------------------|--------------------|---------|-------------------------------|--------|----------|------|
  | f0ebdd47 | Test_Simulation                                      | bom_single_level   | applied | 2026-09-22 21:31:17.312033+00 | 2      | 2        | 0    |
  | 2a56d7a8 | Test_Simulation                                      | inbound_logistics  | applied | 2026-09-22 21:31:45.555541+00 | 4      | 4        | 0    |
  | 46a1c85e | Test_Simulation                                      | outbound_logistics | applied | 2026-09-22 21:32:00.898271+00 | 1      | 1        | 0    |
  | 9102e4ce | Test_MTS                                             | bom_single_level   | applied | 2026-09-29 09:18:32.243211+00 | 2      | 2        | 0    |
  | b0b2dca6 | Test_MTS                                             | inbound_logistics  | applied | 2026-09-29 09:18:55.882156+00 | 4      | 4        | 0    |
  | 107e6ed7 | Test_MTS                                             | outbound_logistics | applied | 2026-09-29 09:19:14.027368+00 | 1      | 1        | 0    |
  | 7bb7bfb1 | Project AA - version 3                               | bom_multi_level    | applied | 2026-10-09 08:31:49.026568+00 | 396    | 0        | 0    |
  | 0f67a2a3 | Project AA - version 3                               | outbound_logistics | applied | 2026-10-09 08:33:29.940597+00 | 1      | 1        | 0    |
  | c44c446a | Project AA - version 3                               | bom_multi_level    | applied | 2026-10-09 08:44:45.099603+00 | 397    | 396      | 0    |
  | 4e655610 | Project AA - version 3                               | inbound_logistics  | applied | 2026-10-09 09:49:10.781732+00 | 353    | 305      | 0    |
  | a6d9edf1 | Project TRON - version 2                             | outbound_logistics | applied | 2026-10-27 15:59:51.609048+00 | 17     | 17       | 0    |
  | 7a97816e | Project TRON - version 2                             | bom_single_level   | applied | 2026-10-27 16:00:12.055838+00 | 599    | 599      | 0    |
  | 8719324a | Project TRON - version 2                             | inbound_logistics  | applied | 2026-10-27 16:23:35.776427+00 | 635    | 635      | 0    |
  | bee0570f | Demo — Large Network (100 products, 1 000 suppliers) | bom_multi_level    | applied | 2026-11-05 20:39:41.379185+00 | 734    | 0        | 0    |
  | f2fc6e5f | Demo — Large Network (100 products, 1 000 suppliers) | bom_multi_level    | applied | 2026-11-05 20:47:05.891034+00 | 734    | 0        | 0    |
  | 294fd4df | Demo — Large Network (100 products, 1 000 suppliers) | bom_multi_level    | applied | 2026-11-05 20:47:08.453029+00 | 747    | 0        | 0    |
  | 87ecee7c | Demo — Large Network (100 products, 1 000 suppliers) | bom_multi_level    | applied | 2026-11-05 20:47:14.148909+00 | 728    | 0        | 0    |
  | e1a6bfd2 | Demo — Large Network (100 products, 1 000 suppliers) | bom_multi_level    | applied | 2026-11-05 20:47:23.785235+00 | 710    | 0        | 0    |
  | ce657826 | Demo — Large Network (100 products, 1 000 suppliers) | bom_multi_level    | applied | 2026-11-06 12:39:28.057417+00 | 734    | 0        | 0    |
  | 3b69a86b | Demo — Large Network (100 products, 1 000 suppliers) | bom_multi_level    | applied | 2026-11-06 12:39:36.372593+00 | 747    | 0        | 0    |
  | 23b52f27 | Demo — Large Network (100 products, 1 000 suppliers) | bom_multi_level    | applied | 2026-11-06 12:39:41.764321+00 | 728    | 0        | 0    |
  | 32402e36 | Demo — Large Network (100 products, 1 000 suppliers) | bom_multi_level    | applied | 2026-11-06 12:39:51.079649+00 | 710    | 0        | 0    |
  | 2c472d4a | Demo — Large Network (100 products, 1 000 suppliers) | bom_multi_level    | applied | 2026-11-06 12:39:55.835959+00 | 710    | 0        | 0    |
  | 3bd94cb6 | Demo — Large Network (100 products, 1 000 suppliers) | bom_multi_level    | applied | 2026-11-06 12:40:05.70461+00  | 728    | 0        | 0    |
  | 66e4a387 | Demo — Large Network (100 products, 1 000 suppliers) | bom_multi_level    | applied | 2026-11-06 12:40:21.94196+00  | 308    | 0        | 0    |
  | 3fcbcbe1 | Demo — Large Network (100 products, 1 000 suppliers) | bom_multi_level    | applied | 2026-11-06 12:40:44.349675+00 | 108    | 0        | 0    |
  | 434d57ce | Demo — Large Network (100 products, 1 000 suppliers) | bom_multi_level    | applied | 2026-11-06 12:40:52.349484+00 | 95     | 0        | 0    |
  | 5a042aef | Demo — Large Network (100 products, 1 000 suppliers) | inbound_logistics  | applied | 2026-11-06 12:41:15.264566+00 | 350    | 0        | 0    |
  | 06c3ce30 | Demo — Large Network (100 products, 1 000 suppliers) | inbound_logistics  | applied | 2026-11-06 12:42:07.696726+00 | 43     | 0        | 0    |
  | de48b7e7 | Demo — Large Network (100 products, 1 000 suppliers) | inbound_logistics  | applied | 2026-11-06 12:42:14.04283+00  | 44     | 0        | 0    |
  | d05884d8 | Demo — Large Network (100 products, 1 000 suppliers) | inbound_logistics  | applied | 2026-11-06 12:42:45.321389+00 | 44     | 0        | 0    |
  | 860c3578 | Demo — Large Network (100 products, 1 000 suppliers) | inbound_logistics  | applied | 2026-11-06 12:43:03.68151+00  | 22     | 0        | 0    |
- **22 applied run(s) name fewer tier-2 rows than they staged** — either the rows were removed after the promotion, or the promotion wrote them without `source_row_id`. Read the run before reading this as a loss.

**(4c) every statement that wrote a landable table since `ingest-file` went live** (`audit_logs`, plane `data`):
  | at                            | tbl                | action | rows_after | rows_before | actor                    |
  |-------------------------------|--------------------|--------|------------|-------------|--------------------------|
  | 2026-09-22 21:31:17.312033+00 | bom_single_level   | insert | 2          | 0           | SuperUser3@suresuite.com |
  | 2026-09-22 21:31:45.555541+00 | inbound_logistics  | insert | 4          | 0           | SuperUser3@suresuite.com |
  | 2026-09-22 21:32:00.898271+00 | outbound_logistics | insert | 1          | 0           | SuperUser3@suresuite.com |
  | 2026-09-22 21:32:43.07732+00  | suppliers          | insert | 4          | 0           | SuperUser3@suresuite.com |
  | 2026-09-22 21:32:43.07732+00  | products           | insert | 1          | 0           | SuperUser3@suresuite.com |
  | 2026-09-22 21:32:43.07732+00  | materials          | insert | 2          | 0           | SuperUser3@suresuite.com |
  | 2026-09-22 21:35:44.45522+00  | bom_single_level   | insert | 271        | 0           | modeler1@gmail.com       |
  | 2026-09-22 21:35:57.271502+00 | bom_single_level   | delete | 0          | 200         | (unknown)                |
  | 2026-09-22 21:35:57.774263+00 | bom_single_level   | delete | 0          | 71          | (unknown)                |
  | 2026-09-22 21:48:37.115589+00 | suppliers          | update | 4          | 4           | SuperUser3@suresuite.com |
  | 2026-09-29 09:18:32.243211+00 | bom_single_level   | insert | 2          | 0           | SuperUser3@suresuite.com |
  | 2026-09-29 09:18:55.882156+00 | inbound_logistics  | insert | 4          | 0           | SuperUser3@suresuite.com |
  | 2026-09-29 09:19:14.027368+00 | outbound_logistics | insert | 1          | 0           | SuperUser3@suresuite.com |
  | 2026-09-29 09:19:26.682099+00 | materials          | insert | 2          | 0           | SuperUser3@suresuite.com |
  | 2026-09-29 09:19:26.682099+00 | products           | insert | 1          | 0           | SuperUser3@suresuite.com |
  | 2026-09-29 09:19:26.682099+00 | suppliers          | insert | 4          | 0           | SuperUser3@suresuite.com |
  | 2026-09-29 09:42:00.860518+00 | materials          | update | 2          | 2           | SuperUser3@suresuite.com |
  | 2026-09-29 18:02:33.496987+00 | outbound_logistics | delete | 0          | 10          | modeler1@gmail.com       |
  | 2026-09-29 18:02:33.496987+00 | inbound_logistics  | delete | 0          | 123         | modeler1@gmail.com       |
  | 2026-09-29 18:02:33.496987+00 | bom_single_level   | delete | 0          | 95          | modeler1@gmail.com       |
  | 2026-09-29 23:38:59.428801+00 | bom_multi_level    | delete | 0          | 396         | modeler1@gmail.com       |
  | 2026-09-29 23:38:59.428801+00 | inbound_logistics  | delete | 0          | 305         | modeler1@gmail.com       |
  | 2026-09-29 23:38:59.428801+00 | outbound_logistics | delete | 0          | 1           | modeler1@gmail.com       |
  | 2026-09-29 23:38:59.428801+00 | materials          | delete | 0          | 179         | modeler1@gmail.com       |
  | 2026-09-29 23:38:59.428801+00 | products           | delete | 0          | 1           | modeler1@gmail.com       |
  | 2026-09-29 23:38:59.428801+00 | suppliers          | delete | 0          | 32          | modeler1@gmail.com       |
  | 2026-09-29 23:38:59.428801+00 | customers          | delete | 0          | 1           | modeler1@gmail.com       |
  | 2026-09-30 12:25:41.980607+00 | bom_single_level   | delete | 0          | 596         | modeler1@gmail.com       |
  | 2026-09-30 12:25:41.980607+00 | inbound_logistics  | delete | 0          | 560         | modeler1@gmail.com       |
  | 2026-09-30 12:25:41.980607+00 | outbound_logistics | delete | 0          | 17          | modeler1@gmail.com       |
  | 2026-09-30 12:25:41.980607+00 | materials          | delete | 0          | 560         | modeler1@gmail.com       |
  | 2026-09-30 12:25:41.980607+00 | products           | delete | 0          | 17          | modeler1@gmail.com       |
  | 2026-09-30 12:25:41.980607+00 | suppliers          | delete | 0          | 60          | modeler1@gmail.com       |
  | 2026-09-30 12:25:41.980607+00 | customers          | delete | 0          | 1           | modeler1@gmail.com       |
  | 2026-10-09 08:31:49.026568+00 | bom_multi_level    | insert | 396        | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-09 08:33:29.940597+00 | outbound_logistics | insert | 1          | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-09 08:44:45.099603+00 | bom_multi_level    | update | 396        | 396         | phu.nguyen@hwr-berlin.de |
  | 2026-10-09 09:49:10.781732+00 | inbound_logistics  | insert | 305        | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-09 13:08:02.450946+00 | suppliers          | insert | 32         | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-09 13:08:02.450946+00 | materials          | insert | 179        | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-09 13:08:02.450946+00 | products           | insert | 1          | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-12 09:57:52.979964+00 | inbound_logistics  | insert | 1          | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-12 09:58:12.155821+00 | suppliers          | insert | 1          | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-12 09:58:12.155821+00 | materials          | insert | 1          | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-12 10:06:42.88862+00  | inbound_logistics  | insert | 1          | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-12 10:06:47.612027+00 | inbound_logistics  | insert | 1          | 0           | (unknown)                |
  | 2026-10-12 10:06:47.668068+00 | inbound_logistics  | insert | 1          | 0           | (unknown)                |
  | 2026-10-12 10:07:01.096457+00 | inbound_logistics  | insert | 1          | 0           | (unknown)                |
  | 2026-10-12 10:07:35.82362+00  | inbound_logistics  | insert | 1          | 0           | (unknown)                |
  | 2026-10-12 10:07:56.683592+00 | inbound_logistics  | insert | 1          | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-12 10:08:49.902419+00 | materials          | insert | 6          | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-12 10:08:53.172687+00 | inbound_logistics  | insert | 1          | 0           | (unknown)                |
  | 2026-10-12 10:09:25.450567+00 | inbound_logistics  | insert | 1          | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-12 10:09:50.260118+00 | inbound_logistics  | insert | 1          | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-12 10:10:12.496887+00 | inbound_logistics  | insert | 1          | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-12 10:10:26.758701+00 | materials          | insert | 4          | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-12 10:11:08.290464+00 | inbound_logistics  | insert | 1          | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-12 10:11:27.847968+00 | inbound_logistics  | insert | 1          | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-12 10:14:03.283986+00 | inbound_logistics  | insert | 1          | 0           | phu.nguyen@hwr-berlin.de |
  | 2026-10-12 10:14:22.139345+00 | inbound_logistics  | insert | 1          | 0           | phu.nguyen@hwr-berlin.de |

**(5) is `ingest-file` published?** (Management API, GET):
- **LIVE** — version 142, status ACTIVE, verify_jwt true, updated 2026-12-23T17:16:09.762Z.
- **(6) `ingest-file` invocations** — QUERY FAILED: `HTTP 410: {"message":"The logs.all endpoint has been removed. Use GET /v1/projects/{ref}/analytics/endpoints/logs instead. See https://supabase.com/changelog/48235-migration-of-supabase-management-api-logs-all-analytics-endpoint-to-logs-endpoint"}`
- **(6) `ingest-file` console** — QUERY FAILED: `HTTP 410: {"message":"The logs.all endpoint has been removed. Use GET /v1/projects/{ref}/analytics/endpoints/logs instead. See https://supabase.com/changelog/48235-migration-of-supabase-management-api-logs-all-analytics-endpoint-to-logs-endpoint"}`
- **(7) `delete-project` invocations** — QUERY FAILED: `HTTP 410: {"message":"The logs.all endpoint has been removed. Use GET /v1/projects/{ref}/analytics/endpoints/logs instead. See https://supabase.com/changelog/48235-migration-of-supabase-management-api-logs-all-analytics-endpoint-to-logs-endpoint"}`
- **(7) `delete-project` console** — QUERY FAILED: `HTTP 410: {"message":"The logs.all endpoint has been removed. Use GET /v1/projects/{ref}/analytics/endpoints/logs instead. See https://supabase.com/changelog/48235-migration-of-supabase-management-api-logs-all-analytics-endpoint-to-logs-endpoint"}`

## (8) §4 D170 — why a deletion still fails after the fix shipped


**(8a) every trigger that fires on a DELETE of a table `delete_project` empties:**
  | tbl                          | trigger                                   | level     | timing | events      | fn                                    | enabled |
  |------------------------------|-------------------------------------------|-----------|--------|-------------|---------------------------------------|---------|
  | bom_multi_level              | audit_bom_multi_level_delete              | statement | after  | del         | audit_tier_write                      | O       |
  | bom_multi_level              | bom_ml_completion_del                     | statement | after  | del         | update_project_completion_stmt        | O       |
  | bom_multi_level              | graph_state_touch_del                     | statement | after  | del         | _graph_state_touch_del                | O       |
  | bom_multi_level              | trg_bom_multi_level_rebuild_lanes_del     | statement | after  | del         | auto_rebuild_supply_chain_lanes       | O       |
  | bom_single_level             | audit_bom_single_level_delete             | statement | after  | del         | audit_tier_write                      | O       |
  | bom_single_level             | bom_sl_completion_del                     | statement | after  | del         | update_project_completion_stmt        | O       |
  | bom_single_level             | graph_state_touch_del                     | statement | after  | del         | _graph_state_touch_del                | O       |
  | bom_single_level             | trg_bom_single_level_rebuild_lanes_del    | statement | after  | del         | auto_rebuild_supply_chain_lanes       | O       |
  | disruption_scenarios         | audit_disruption_scenarios_delete         | statement | after  | del         | audit_tier_write                      | O       |
  | inbound_logistics            | audit_inbound_logistics_delete            | statement | after  | del         | audit_tier_write                      | O       |
  | inbound_logistics            | graph_state_touch_del                     | statement | after  | del         | _graph_state_touch_del                | O       |
  | inbound_logistics            | inbound_completion_del                    | statement | after  | del         | update_project_completion_stmt        | O       |
  | inbound_logistics            | trg_inbound_logistics_rebuild_lanes_del   | statement | after  | del         | auto_rebuild_supply_chain_lanes       | O       |
  | multi_tier_supply_chain      | audit_multi_tier_supply_chain_delete      | statement | after  | del         | audit_tier_write                      | O       |
  | multi_tier_supply_chain      | graph_state_touch_del                     | statement | after  | del         | _graph_state_touch_del                | O       |
  | multi_tier_supply_chain      | multi_tier_completion_del                 | statement | after  | del         | update_project_completion_stmt        | O       |
  | network_edges                | aud_network_edges_completion              | row       | after  | ins/del/upd | update_project_completion_status      | O       |
  | network_edges                | audit_network_edges_delete                | statement | after  | del         | audit_tier_write                      | O       |
  | network_edges                | completion_touch_del                      | statement | after  | del         | _project_completion_touch             | O       |
  | network_edges                | graph_state_touch_del                     | statement | after  | del         | _graph_state_touch_del                | O       |
  | network_nodes                | aud_network_nodes_completion              | row       | after  | ins/del/upd | update_project_completion_status      | O       |
  | network_nodes                | audit_network_nodes_delete                | statement | after  | del         | audit_tier_write                      | O       |
  | network_nodes                | completion_touch_del                      | statement | after  | del         | _project_completion_touch             | O       |
  | network_nodes                | graph_state_touch_del                     | statement | after  | del         | _graph_state_touch_del                | O       |
  | node_list                    | audit_node_list_delete                    | statement | after  | del         | audit_tier_write                      | O       |
  | outbound_logistics           | audit_outbound_logistics_delete           | statement | after  | del         | audit_tier_write                      | O       |
  | outbound_logistics           | graph_state_touch_del                     | statement | after  | del         | _graph_state_touch_del                | O       |
  | outbound_logistics           | outbound_completion_del                   | statement | after  | del         | update_project_completion_stmt        | O       |
  | outbound_logistics           | trg_outbound_logistics_rebuild_lanes_del  | statement | after  | del         | auto_rebuild_supply_chain_lanes       | O       |
  | supply_chain_data            | audit_supply_chain_data_delete            | statement | after  | del         | audit_tier_write                      | O       |
  | supply_chain_data            | trg_scd_auto_refresh_node_list_del        | statement | after  | del         | auto_refresh_node_list_on_lane_change | O       |
  | supply_chain_data_multi_tier | audit_supply_chain_data_multi_tier_delete | statement | after  | del         | audit_tier_write                      | O       |
  | supply_chain_data_multi_tier | trg_scdmt_auto_refresh_node_list_del      | statement | after  | del         | auto_refresh_node_list_on_lane_change | O       |

**(8b) foreign keys pointing INTO them** (`on_delete`: a=no action, r=restrict, c=cascade, n=set null; an unindexed child makes every parent delete a scan):
  | child                          | parent             | on_delete | child_indexed |
  |--------------------------------|--------------------|-----------|---------------|
  | analysis_runs                  | projects           | c         | true          |
  | bom_multi_level                | projects           | c         | true          |
  | bom_single_level               | projects           | c         | true          |
  | chat_plans                     | projects           | c         | false         |
  | chat_threads                   | projects           | n         | false         |
  | customers                      | projects           | c         | true          |
  | customers                      | projects           | c         | true          |
  | dataset_versions               | projects           | c         | true          |
  | delegation_grants              | projects           | c         | false         |
  | demand_forecasts               | projects           | c         | true          |
  | disruption_scenario_profiles   | projects           | c         | true          |
  | experiments                    | projects           | c         | true          |
  | external_evidence              | projects           | c         | true          |
  | graph_level_versions           | projects           | c         | true          |
  | inbound_logistics              | projects           | c         | true          |
  | ingest_runs                    | projects           | c         | true          |
  | materials                      | projects           | c         | true          |
  | model_validation_evidence      | projects           | c         | false         |
  | model_validations              | projects           | c         | true          |
  | multi_tier_supply_chain        | projects           | c         | true          |
  | network_summary                | projects           | c         | false         |
  | node_list                      | projects           | c         | true          |
  | outbound_logistics             | projects           | c         | true          |
  | policy_defaults                | projects           | c         | true          |
  | policy_overrides               | projects           | c         | true          |
  | policy_versions                | projects           | c         | true          |
  | products                       | projects           | c         | true          |
  | project_erp_links              | projects           | c         | true          |
  | project_graph_state            | projects           | c         | true          |
  | project_members                | projects           | c         | true          |
  | project_memory                 | projects           | c         | true          |
  | proposals                      | projects           | c         | true          |
  | recovery_playbooks             | projects           | c         | true          |
  | run_decision_traces            | projects           | c         | false         |
  | run_item_series                | projects           | c         | false         |
  | run_replications               | projects           | c         | false         |
  | run_usage                      | projects           | c         | false         |
  | scenarios                      | projects           | c         | true          |
  | simulation_cache               | projects           | c         | true          |
  | simulation_job_magnitudes      | projects           | c         | true          |
  | simulation_jobs                | projects           | c         | true          |
  | simulation_performance_metrics | projects           | c         | false         |
  | simulation_runs                | projects           | c         | true          |
  | suppliers                      | projects           | c         | true          |
  | supply_chain_data              | projects           | c         | true          |
  | supply_chain_data              | projects           | c         | true          |
  | tier2_suppliers                | projects           | c         | true          |
  | tier3_suppliers                | projects           | c         | true          |
  | user_files                     | projects           | n         | false         |
  | simulation_jobs                | simulation_results | c         | false         |

**(8c) the time budget each role runs under** (`statement_timeout` in `settings`):
  | role          | settings                                                                                 |
  |---------------|------------------------------------------------------------------------------------------|
  | anon          | {statement_timeout=3s}                                                                   |
  | authenticated | {statement_timeout=8s}                                                                   |
  | authenticator | {"session_preload_libraries=supautils, safeupdate",statement_timeout=8s,lock_timeout=8s} |
  | postgres      | {"search_path=\"\\$user\", public, extensions"}                                          |
  | service_role  |                                                                                          |

**(8d) every project still present, with the rows a deletion must remove:**
  | name                                                 | id                                   | updated                       | nn   | ne   | scd  | scdmt | nl   | bsl  | sr |
  |------------------------------------------------------|--------------------------------------|-------------------------------|------|------|------|-------|------|------|----|
  | Aumovio                                              | 6d721b5d-ca53-4be8-9a40-e668a5387e1b | 2026-10-31 20:57:56.160005+00 | 810  | 958  | 2575 | 2575  | 439  | 2202 | 0  |
  | Demo — Control Unit Supply Network                   | 71d40a72-f350-44f0-a887-6087713a8df5 | 2026-11-12 15:38:23.285224+00 | 41   | 45   | 23   | 26    | 27   | 0    | 0  |
  | Demo — Large Network (100 products, 1 000 suppliers) | ec22cdcd-6570-4574-80ee-4757f0e994d8 | 2026-11-06 12:52:13.742349+00 | 3101 | 5207 | 6958 | 8114  | 3826 | 0    | 0  |
  | Demo — Large Network (100 products, 500 suppliers)   | 6c594fe2-1a50-4dbc-b730-0ac1f50a6d57 | 2026-11-12 14:44:23.148835+00 | 1551 | 2595 | 6915 | 8093  | 3319 | 0    | 0  |
  | Example — 1P/2M/3S                                   | 16a68569-5fcb-43ef-b2bc-1dc62a31617e | 2026-09-15 22:21:11.650418+00 | 0    | 0    | 6    | 6     | 7    | 2    | 0  |
  | Project AA - ver3                                    | 8724f960-b612-4bd5-a010-ab3250849f6a | 2026-10-31 20:57:56.160005+00 | 1385 | 2129 | 501  | 718   | 294  | 0    | 31 |
  | Project AA - version 3                               | 22bf0ca7-88cd-4e4f-8a33-c850fa3a852b | 2026-10-31 20:57:56.160005+00 | 1385 | 2129 | 517  | 718   | 295  | 0    | 0  |
  | Project TRON - version 2                             | ebbdec67-4cf7-4df9-974a-0fdcbed63b08 | 2026-10-31 20:57:56.160005+00 | 0    | 0    | 1251 | 1251  | 639  | 599  | 0  |
  | Test_MTS                                             | 3750c886-2850-4d7f-b3c5-3d8118c06f2c | 2026-10-31 20:57:56.160005+00 | 0    | 0    | 7    | 7     | 8    | 2    | 0  |
  | Test_Simulation                                      | 50141cd1-9285-4d91-a7d1-dbd91a3ffcb5 | 2026-10-31 20:57:56.160005+00 | 0    | 0    | 7    | 7     | 8    | 2    | 0  |

**(8e) every delete the audit recorded since `delete-project` was republished (22:47Z):**
  | at                            | tbl                          | action | actor                               |
  |-------------------------------|------------------------------|--------|-------------------------------------|
  | 2026-11-19 15:08:50.021398+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-19 15:08:47.806456+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-19 15:08:45.272285+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-17 23:47:03.519072+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-17 23:47:00.766499+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-17 23:46:58.030011+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-16 14:51:50.284492+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-16 14:51:47.739453+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-15 23:26:52.266209+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-15 23:26:49.859409+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-15 21:22:22.101658+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-15 20:10:13.28418+00  | scenarios                    | delete | (unknown)                           |
  | 2026-11-15 20:10:10.59362+00  | scenarios                    | delete | (unknown)                           |
  | 2026-11-12 15:44:02.045513+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-12 15:35:48.833556+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-12 15:35:45.156848+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-12 15:35:42.616132+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-12 15:26:47.655878+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-12 15:26:47.162931+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-12 15:26:46.931123+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-12 15:26:46.204085+00 | policy_versions              | delete | superuser3+demo-owner@suresuite.com |
  | 2026-11-12 15:26:45.880561+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-12 15:26:45.633148+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-12 15:26:45.238957+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-12 15:16:49.905955+00 | scenarios                    | delete | (unknown)                           |
  | 2026-11-06 12:50:47.081819+00 | supply_chain_data            | delete | SuperUser3@suresuite.com            |
  | 2026-11-06 12:50:47.081819+00 | supply_chain_data_multi_tier | delete | SuperUser3@suresuite.com            |
  | 2026-11-06 12:43:03.68151+00  | supply_chain_data            | delete | SuperUser3@suresuite.com            |
  | 2026-11-06 12:43:03.68151+00  | supply_chain_data_multi_tier | delete | SuperUser3@suresuite.com            |
  | 2026-11-06 12:42:45.321389+00 | supply_chain_data            | delete | SuperUser3@suresuite.com            |
  | 2026-11-06 12:42:45.321389+00 | supply_chain_data_multi_tier | delete | SuperUser3@suresuite.com            |
  | 2026-11-06 12:42:14.04283+00  | supply_chain_data            | delete | SuperUser3@suresuite.com            |
  | 2026-11-06 12:42:14.04283+00  | supply_chain_data_multi_tier | delete | SuperUser3@suresuite.com            |
  | 2026-11-06 12:42:07.696726+00 | supply_chain_data            | delete | SuperUser3@suresuite.com            |
  | 2026-11-06 12:42:07.696726+00 | supply_chain_data_multi_tier | delete | SuperUser3@suresuite.com            |
  | 2026-11-06 12:41:15.264566+00 | supply_chain_data_multi_tier | delete | SuperUser3@suresuite.com            |
  | 2026-11-06 12:40:52.349484+00 | supply_chain_data_multi_tier | delete | SuperUser3@suresuite.com            |
  | 2026-11-06 12:40:44.349675+00 | supply_chain_data_multi_tier | delete | SuperUser3@suresuite.com            |
  | 2026-11-06 12:40:21.94196+00  | supply_chain_data_multi_tier | delete | SuperUser3@suresuite.com            |
  | 2026-11-06 12:40:05.70461+00  | supply_chain_data_multi_tier | delete | SuperUser3@suresuite.com            |
- **(8f) postgres log since the fix deployed** — QUERY FAILED: `HTTP 410: {"message":"The logs.all endpoint has been removed. Use GET /v1/projects/{ref}/analytics/endpoints/logs instead. See https://supabase.com/changelog/48235-migration-of-supabase-management-api-logs-all-analytics-endpoint-to-logs-endpoint"}`

### WP 4.1 — what the `schema_version` bump costs, counted before it happens
<!-- at 2026-12-23T17:18:59.929Z -->

  | dataset_versions | projects_with_a_version | distinct_graph_hashes | projects |
  |------------------|-------------------------|-----------------------|----------|
  | 49               | 10                      | 49                    | 10       |
- Every one of these 49 rows is IMMUTABLE and keeps its stored `snapshot` and `graph_hash`. The bump does not rewrite them; it means the NEXT `snapshot_dataset` call inserts a new version instead of deduping against the latest, which is the intended behaviour and not the cost. The cost is below.
  | runs | runs_bound_to_a_version | runs_with_a_graph_hash | runs_whose_version_is_gone |
  |------|-------------------------|------------------------|----------------------------|
  | 200  | 200                     | 200                    | 0                          |
- Every bound run resolves its version. The bump cannot change this: `dataset_versions` rows are never updated and never deleted by any path this package touches, and the FK is `ON DELETE SET NULL`.
  | proposals | live | live_grounded_on_graph_hash | live_and_fresh_today | already_expired |
  |-----------|------|-----------------------------|----------------------|-----------------|
  | 11        | 0    | 0                           | 0                    | 0               |
- No live proposal is grounded on a `graph_hash`, so the bump expires nothing. The write path exists and is unexercised; the decision costs nothing today and would cost `live_grounded_on_graph_hash` proposals on any day it is not zero.
  | validation_cards | active_cards | active_and_data_fresh_today |
  |------------------|--------------|-----------------------------|
  | 54               | 34           | 34                          |
- 34 active card(s) match their project's hash today and will report `drift: ["data"]` from the deploy onward. **This one is display-only and reversible** — the badge is derived at read time (`useModelValidation`), no column is written, and re-validating clears it.
  | memories | grounded_on_graph_hash |
  |----------|------------------------|
  | 1        | 1                      |
- Display-only and reversible, same as the cards: `useProjectMemory` compares at read time.

### WP 4.1 — the tables the hash starts covering, and the three that hold nothing
<!-- at 2026-12-23T17:19:08.090Z -->

  | tbl                     | rows  | projects |
  |-------------------------|-------|----------|
  | bom_multi_level         | 10525 | 5        |
  | customers               | 3     | 3        |
  | multi_tier_supply_chain | 0     | 0        |
  | tier2_suppliers         | 0     | 0        |
  | tier3_suppliers         | 0     | 0        |
- **`hash_network`'s three tables hold ZERO rows in every project**, which is the settled decision's second clause measured rather than asserted. The half is free to add and is UNEXERCISED until somebody uploads one: a green test on it is not a working path.

### WP 4.1 — did the bump actually reach production?
<!-- at 2026-12-23T17:19:09.581Z -->

  | domain_columns | wp41_functions |
  |----------------|----------------|
  | 2              | 9              |
- Landed: both domain columns and all nine functions are present.
  | project_id                           | schema_version | has_inputs | has_network | inputs_hash | network_hash |
  |--------------------------------------|----------------|------------|-------------|-------------|--------------|
  | 8724f960-b612-4bd5-a010-ab3250849f6a | 3              | true       | true        | true        | true         |
  | 16a68569-5fcb-43ef-b2bc-1dc62a31617e | 3              | true       | true        | true        | true         |
  | 6d721b5d-ca53-4be8-9a40-e668a5387e1b | 3              | true       | true        | true        | true         |
  | 50141cd1-9285-4d91-a7d1-dbd91a3ffcb5 | 3              | true       | true        | true        | true         |
  | 3750c886-2850-4d7f-b3c5-3d8118c06f2c | 3              | true       | true        | true        | true         |
- Every project builds a v3 snapshot with both domains, and both domain hashes compute.
  | versions | pre_bump_still_matching | post_bump_matching_expected | without_domain_hashes |
  |----------|-------------------------|-----------------------------|-----------------------|
  | 49       | 0                       | 9                           | 2                     |
- 9 POST-bump version(s) match their project's current
  hash, which is correct: a v2 version on a project nobody has edited since
  should match. This row used to be counted as a failure.
- All 49 version(s) read dirty against the live project, and 2 carry no domain hashes — correct and not backfillable: a v1 snapshot has no `network` domain. The next freeze on each project writes all three.

### WP 4.1 — D36's six PostgREST writers, as the audit log holds them
<!-- at 2026-12-23T17:19:14.566Z -->

  | target_type          | action            | rows  | actor_known | actor_unknown |
  |----------------------|-------------------|-------|-------------|---------------|
  | supply_chain_data    | update            | 10306 | 6           | 10300         |
  | network_nodes        | update            | 2282  | 16          | 2266          |
  | scenarios            | update            | 943   | 72          | 871           |
  | scenarios            | insert            | 182   | 0           | 182           |
  | scenarios            | delete            | 97    | 2           | 95            |
  | policy_defaults      | update            | 128   | 41          | 87            |
  | node_list            | update            | 1976  | 1898        | 78            |
  | project_graph_state  | update            | 24264 | 24188       | 76            |
  | graph_level_versions | insert            | 129   | 98          | 31            |
  | materials            | update            | 27    | 1           | 26            |
  | dataset_versions     | update            | 64    | 40          | 24            |
  | suppliers            | update            | 17    | 1           | 16            |
  | dataset_versions     | insert            | 50    | 38          | 12            |
  | project_graph_state  | insert            | 13    | 3           | 10            |
  | products             | update            | 9     | 0           | 9             |
  | materials            | insert            | 16    | 8           | 8             |
  | inbound_logistics    | insert            | 47    | 41          | 6             |
  | policy_versions      | insert            | 138   | 133         | 5             |
  | products             | insert            | 9     | 4           | 5             |
  | suppliers            | insert            | 10    | 5           | 5             |
  | policy_overrides     | delete            | 167   | 163         | 4             |
  | recovery_playbooks   | update            | 3     | 0           | 3             |
  | bom_single_level     | delete            | 6     | 4           | 2             |
  | network_nodes        | insert            | 9936  | 9934        | 2             |
  | node_list            | delete            | 7     | 5           | 2             |
  | policy_overrides     | insert            | 57    | 55          | 2             |
  | policy_overrides     | update            | 104   | 102         | 2             |
  | policy_versions      | update            | 7     | 5           | 2             |
  | analysis_runs        | update            | 60    | 59          | 1             |
  | bom_multi_level      | delete            | 5     | 4           | 1             |
  | customers            | insert            | 1     | 0           | 1             |
  | graph_level_versions | update            | 1     | 0           | 1             |
  | inbound_logistics    | delete            | 6     | 5           | 1             |
  | model_validations    | update            | 93    | 92          | 1             |
  | policy_defaults      | delete            | 11    | 10          | 1             |
  | policy_overrides     | remediate         | 1     | 0           | 1             |
  | policy_presets       | update            | 1     | 0           | 1             |
  | tier2_lane_tables    | natural_key_dedup | 1     | 0           | 1             |
  | analysis_results     | delete            | 1     | 1           | 0             |
  | analysis_results     | insert            | 56    | 56          | 0             |
- **14141 data-plane row(s) record `actor_known: false`.** That is honest and it is not attribution (§2.1 `audit-actor`). This package moves the six PostgREST writes into RPCs that take the actor as a parameter; the after-run is how we find out whether the number moved for a path anyone actually ran.

### WP 4.2 — the four DERIVED tables, and D19 as a quantity
<!-- at 2026-12-23T17:19:16.111Z -->

  | tbl             | rows  | projects | rows_with_computed | rows_geocoded |
  |-----------------|-------|----------|--------------------|---------------|
  | node_list       | 8862  | 10       | 669                | 1662          |
  | network_nodes   | 8273  | 6        | 5131               | 7980          |
  | network_edges   | 13063 | 6        | 0                  | 0             |
  | network_summary | 0     | 0        | 0                  | 0             |

- **30198 row(s) across the four tables, 5800 of them carrying at least one COMPUTED column and NONE of them carrying an input hash** — no tier-3 table has `computed_from_hash` yet. That is D19 as a number rather than an adjective, and it is WP 4.3's before-figure.
  | project                                              | node_list | network_nodes | network_edges | network_summary | nodes_with_metrics |
  |------------------------------------------------------|-----------|---------------|---------------|-----------------|--------------------|
  | Project AA - ver3                                    | 294       | 1385          | 2129          | 0               | 1385               |
  | Example — 1P/2M/3S                                   | 7         | 0             | 0             | 0               | 0                  |
  | Aumovio                                              | 439       | 810           | 958           | 0               | 810                |
  | Test_Simulation                                      | 8         | 0             | 0             | 0               | 0                  |
  | Test_MTS                                             | 8         | 0             | 0             | 0               | 0                  |
  | Project AA - version 3                               | 295       | 1385          | 2129          | 0               | 1385               |
  | Project TRON - version 2                             | 639       | 0             | 0             | 0               | 0                  |
  | Demo — Control Unit Supply Network                   | 27        | 41            | 45            | 0               | 0                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3826      | 3101          | 5207          | 0               | 0                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 3319      | 1551          | 2595          | 0               | 0                  |
  | tbl               | audit_triggers |
  |-------------------|----------------|
  | external_evidence | 0              |
  | model_validations | 0              |
  | network_edges     | 0              |
  | network_nodes     | 0              |
  | network_summary   | 0              |
  | node_list         | 0              |

- **6 of 6 carry no `audit_tier_write` trigger.** They are outside the contract, therefore outside `dataPlaneAudit.test.ts`'s rule, therefore their writes are unattributable with nothing to notice. That is D54 measured rather than described.

### WP 4.2 — did the analysis store reach production?
<!-- at 2026-12-23T17:19:20.577Z -->

  | store_tables | store_functions | partial_unique_key | audit_triggers |
  |--------------|-----------------|--------------------|----------------|
  | 2            | 5               | 1                  | 6              |
- Landed: both tables, all five functions, the partial unique key and all six audit triggers.
  | definition                                                                                                                                                                         |
  |------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
  | CREATE UNIQUE INDEX analysis_runs_key_uniq ON public.analysis_runs USING btree (project_id, analysis_kind, input_hash, params_hash, code_version) WHERE (status <> 'failed'::text) |
  | runs | results | projects | runs_with_no_actor |
  |------|---------|----------|--------------------|
  | 54   | 26814   | 9        | 0                  |
  | rows | null_uid | rows_a_unique_index_would_reject | duplicated_keys |
  |------|----------|----------------------------------|-----------------|
  | 8273 | 0        | 0                                | 0               |

- **0 row(s) across 0 duplicated key(s)** would be rejected by the unique index `calculate-network-science-metrics:115` already names in its `onConflict`. Until it exists that upsert raises `42P10` on every run, the handler logs and carries on, and the per-node update loop then matches nothing (D72). `null_uid` is 0 — a nullable key column means the index must be `NULLS NOT DISTINCT` or it constrains every row except those (D5).

### WP 4.3 / 4.4 — provenance coverage, and D70's realised damage
<!-- at 2026-12-23T17:19:26.908Z -->

  | tbl               | rows  | no_provenance | projects |
  |-------------------|-------|---------------|----------|
  | network_nodes     | 8273  | 3142          | 6        |
  | network_summary   | 0     | 0             | 0        |
  | node_list         | 8862  | 8193          | 10       |
  | supply_chain_data | 18760 | 16162         | 10       |
- **27497 of 35895** derived row(s) carry NO input hash. Those are rows
  written before WP 4.3, and nothing can say whether they are current — the
  freshness badge reports them as `unknown`, which is not the same as stale.
- This is the size of what WP 5.3 cannot migrate: dropping the entity columns
  loses these values with no `analysis_results` row to replace them.
  | expired_for_drift | projects | earliest | latest |
  |-------------------|----------|----------|--------|
  | 0                 | 0        |          |        |
- **Zero.** D70 was closed before it cost anything, which is what WP 4.1's
  measure-before-the-bump discipline bought.
  | live_grounded_on_graph_hash | projects |
  |-----------------------------|----------|
  | 0                           | 0        |
- **Zero.** WP 5.3 can take the bump for the same reason WP 4.1 could.
  | key_present | null_uid |
  |-------------|----------|
  | 1           | 0        |

### §15 · WP 6.2 / 6.4 — before the cascade, and the catalog nothing reads
<!-- at 2026-12-23T17:19:33.167Z -->

  | tbl                       | orphan_rows |
  |---------------------------|-------------|
  | customers                 | 0           |
  | network_summary           | 0           |
  | policy_defaults           | 0           |
  | policy_overrides          | 0           |
  | simulation_job_magnitudes | 0           |
  | tier2_suppliers           | 0           |
  | tier3_suppliers           | 0           |
- **0 row(s)** belong to a project that has been deleted. No screen can
  reach them — every read is `WHERE project_id = <a project you can open>` —
  and nothing has ever removed them.
- `policy_defaults` and `policy_overrides` are the sharp ones: those rows are
  the decisions a user typed into the grid.
- `20260919000005` deletes exactly these and then adds seven `ON DELETE CASCADE`
  keys, so the same query must return 0 everywhere after the merge.
  | rows | system_rows | slugs | user_rows |
  |------|-------------|-------|-----------|
  | 7    | 7           | 7     | 0         |
- **7 row(s)** are seeded here and NO code reads them: not `src/`, not an
  RPC, not an edge function. The presets a user applies are compiled into the
  bundle under `src/lib/policies/presets/`, so this catalog cannot be edited
  into effect — changing a preset needs a deploy.
  | tbl                | rows |
  |--------------------|------|
  | external_evidence  | 0    |
  | policy_presets     | 7    |
  | policy_versions    | 119  |
  | recovery_playbooks | 7    |
  | scenario_templates | 12   |
  | scenarios          | 92   |
- Every one of these is now described, governed and audited by three triggers.
- A table with 0 rows here is not a finding on its own: `external_evidence` fills
  only when an agent has run, and `policy_presets` is D126's subject.

### WP 8.0 — the graph layer, measured before it is changed (D127–D133)
<!-- at 2026-12-23T17:19:37.774Z -->

  | project                                              | bom_level | bom_single | bom_multi | max_bom_depth | inbound | outbound | scd_rows | scdmt_rows |
  |------------------------------------------------------|-----------|------------|-----------|---------------|---------|----------|----------|------------|
  | Project AA - ver3                                    | multi     | 0          | 396       | 4             | 321     | 1        | 501      | 718        |
  | Example — 1P/2M/3S                                   | single    | 2          | 0         | 0             | 3       | 1        | 6        | 6          |
  | Aumovio                                              | single    | 2202       | 0         | 0             | 367     | 6        | 2575     | 2575       |
  | Test_Simulation                                      | single    | 2          | 0         | 0             | 4       | 1        | 7        | 7          |
  | Test_MTS                                             | single    | 2          | 0         | 0             | 4       | 1        | 7        | 7          |
  | Project AA - version 3                               | multi     | 0          | 396       | 4             | 321     | 1        | 517      | 718        |
  | Project TRON - version 2                             | single    | 599        | 0         | 0             | 635     | 17       | 1251     | 1251       |
  | Demo — Control Unit Supply Network                   | multi     | 0          | 13        | 3             | 11      | 2        | 23       | 26         |
  | Demo — Large Network (100 products, 1 000 suppliers) | multi     | 0          | 4868      | 4             | 3054    | 192      | 6958     | 8114       |
  | Demo — Large Network (100 products, 500 suppliers)   | multi     | 0          | 4852      | 4             | 3067    | 174      | 6915     | 8093       |

- **5 of 10 project(s) are `bom_level = 'single'`**, and 0 of those hold ZERO `supply_chain_data_multi_tier` rows. That was **D130**: the edge function built the multi-tier lanes only inside its multi-level branch, so a single-level project's Process-level page was permanently empty and no error said why. **WP 8.2 CLOSED IT IN THE WRITER, AND A NON-ZERO COUNT HERE IS NOT THE EXIT CHECK** — the surviving ETL never reads `projects.bom_level` and builds both lanes from whichever BOM rows exist, but it changed what a combine WRITES and backfilled nothing. A single-level project still reads ZERO here until somebody presses Combine on it. **This line measures ADOPTION, not the fix**, which is the distinction §4 D88 cost three packages to learn.
- **5 single-level project(s) DO hold multi-tier rows**, which the current ETL cannot produce — they predate a change, or were written by another path. Read them before WP 8.2 backfills the lane, because a backfill that assumes the table is empty would double the graph.
- **5 project(s) have a multi-level BOM at all; 4 of them are exactly 4 levels deep.** `ProcessLevelNetwork.tsx`'s ladder calls level 5 a supplier and the inbound lane writes `max BOM depth + 1`, so the ladder is right on the 4-deep ones and wrong on every other one — suppliers there are rendered and labelled `material level N`. That is **D127** as a count of affected projects.
  | project                                              | data_source | level | rows | distinct_from | distinct_to |
  |------------------------------------------------------|-------------|-------|------|---------------|-------------|
  | Aumovio                                              | bom         | 1     | 2202 | 367           | 6           |
  | Aumovio                                              | inbound     | 1     | 367  | 65            | 367         |
  | Aumovio                                              | outbound    | 0     | 6    | 6             | 1           |
  | Demo — Control Unit Supply Network                   | bom         | 1     | 4    | 4             | 1           |
  | Demo — Control Unit Supply Network                   | bom         | 2     | 6    | 6             | 2           |
  | Demo — Control Unit Supply Network                   | bom         | 3     | 3    | 3             | 1           |
  | Demo — Control Unit Supply Network                   | inbound     | 2     | 2    | 2             | 2           |
  | Demo — Control Unit Supply Network                   | inbound     | 3     | 5    | 5             | 5           |
  | Demo — Control Unit Supply Network                   | inbound     | 4     | 4    | 4             | 3           |
  | Demo — Control Unit Supply Network                   | outbound    | 0     | 2    | 1             | 2           |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | 1     | 500  | 488           | 100         |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | 2     | 1625 | 1279          | 300         |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | 3     | 2242 | 1417          | 456         |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | 4     | 501  | 431           | 145         |
  | Demo — Large Network (100 products, 1 000 suppliers) | inbound     | 2     | 321  | 288           | 188         |
  | Demo — Large Network (100 products, 1 000 suppliers) | inbound     | 3     | 1283 | 734           | 733         |
  | Demo — Large Network (100 products, 1 000 suppliers) | inbound     | 4     | 1229 | 741           | 748         |
  | Demo — Large Network (100 products, 1 000 suppliers) | inbound     | 5     | 221  | 203           | 131         |
  | Demo — Large Network (100 products, 1 000 suppliers) | outbound    | 0     | 192  | 100           | 25          |
  | Demo — Large Network (100 products, 500 suppliers)   | bom         | 1     | 500  | 488           | 100         |
  | Demo — Large Network (100 products, 500 suppliers)   | bom         | 2     | 1685 | 1328          | 300         |
  | Demo — Large Network (100 products, 500 suppliers)   | bom         | 3     | 2218 | 1397          | 464         |
  | Demo — Large Network (100 products, 500 suppliers)   | bom         | 4     | 449  | 395           | 130         |
  | Demo — Large Network (100 products, 500 suppliers)   | inbound     | 2     | 320  | 235           | 188         |
  | Demo — Large Network (100 products, 500 suppliers)   | inbound     | 3     | 1328 | 472           | 769         |
  | Demo — Large Network (100 products, 500 suppliers)   | inbound     | 4     | 1223 | 463           | 726         |
  | Demo — Large Network (100 products, 500 suppliers)   | inbound     | 5     | 196  | 159           | 117         |
  | Demo — Large Network (100 products, 500 suppliers)   | outbound    | 0     | 174  | 100           | 25          |
  | Example — 1P/2M/3S                                   | bom         | 1     | 2    | 2             | 1           |
  | Example — 1P/2M/3S                                   | inbound     | 1     | 3    | 3             | 2           |
  | Example — 1P/2M/3S                                   | outbound    | 0     | 1    | 1             | 1           |
  | Project AA - ver3                                    | bom         | 0     | 2    | 2             | 1           |
  | Project AA - ver3                                    | bom         | 1     | 5    | 5             | 2           |
  | Project AA - ver3                                    | bom         | 2     | 29   | 29            | 5           |
  | Project AA - ver3                                    | bom         | 3     | 45   | 45            | 29          |
  | Project AA - ver3                                    | bom         | 4     | 315  | 179           | 29          |
  | Project AA - ver3                                    | inbound     | 4     | 16   | 1             | 16          |
  | Project AA - ver3                                    | inbound     | 5     | 305  | 32            | 179         |
  | Project AA - ver3                                    | outbound    | 0     | 1    | 1             | 1           |
  | Project AA - version 3                               | bom         | 0     | 2    | 2             | 1           |
  | Project AA - version 3                               | bom         | 1     | 5    | 5             | 2           |
  | Project AA - version 3                               | bom         | 2     | 29   | 29            | 5           |
  | Project AA - version 3                               | bom         | 3     | 45   | 45            | 29          |
  | Project AA - version 3                               | bom         | 4     | 315  | 179           | 29          |
  | Project AA - version 3                               | inbound     | 4     | 16   | 1             | 16          |
  | Project AA - version 3                               | inbound     | 5     | 305  | 32            | 179         |
  | Project AA - version 3                               | outbound    | 0     | 1    | 1             | 1           |
  | Project TRON - version 2                             | bom         | 1     | 599  | 560           | 17          |
  | Project TRON - version 2                             | inbound     | 2     | 635  | 61            | 560         |
  | Project TRON - version 2                             | outbound    | 0     | 17   | 17            | 1           |
  | Test_MTS                                             | bom         | 1     | 2    | 2             | 1           |
  | Test_MTS                                             | inbound     | 2     | 4    | 4             | 2           |
  | Test_MTS                                             | outbound    | 0     | 1    | 1             | 1           |
  | Test_Simulation                                      | bom         | 1     | 2    | 2             | 1           |
  | Test_Simulation                                      | inbound     | 2     | 4    | 4             | 2           |
  | Test_Simulation                                      | outbound    | 0     | 1    | 1             | 1           |

- The inbound lane — every row of which is a SUPPLIER edge by construction — occupies level(s) **1, 2, 3, 4, 5**. The ladder recognises a supplier at 5 and above only. Any other value in that list is a supplier the page types as a material.
  | tbl                          | project                                              | to_empty | to_null | from_empty | from_null | bom_level_1_rows |
  |------------------------------|------------------------------------------------------|----------|---------|------------|-----------|------------------|
  | supply_chain_data            | Aumovio                                              | 0        | 0       | 0          | 0         | 2202             |
  | supply_chain_data            | Demo — Control Unit Supply Network                   | 0        | 0       | 0          | 0         | 10               |
  | supply_chain_data            | Demo — Large Network (100 products, 1 000 suppliers) | 0        | 0       | 0          | 0         | 3712             |
  | supply_chain_data            | Demo — Large Network (100 products, 500 suppliers)   | 0        | 0       | 0          | 0         | 3674             |
  | supply_chain_data            | Example — 1P/2M/3S                                   | 0        | 0       | 0          | 0         | 2                |
  | supply_chain_data            | Project AA - ver3                                    | 0        | 0       | 0          | 0         | 179              |
  | supply_chain_data            | Project AA - version 3                               | 0        | 0       | 0          | 0         | 195              |
  | supply_chain_data            | Project TRON - version 2                             | 0        | 0       | 0          | 0         | 599              |
  | supply_chain_data            | Test_MTS                                             | 0        | 0       | 0          | 0         | 2                |
  | supply_chain_data            | Test_Simulation                                      | 0        | 0       | 0          | 0         | 2                |
  | supply_chain_data_multi_tier | Aumovio                                              | 0        | 0       | 0          | 0         | 2202             |
  | supply_chain_data_multi_tier | Demo — Control Unit Supply Network                   | 0        | 0       | 0          | 0         | 4                |
  | supply_chain_data_multi_tier | Demo — Large Network (100 products, 1 000 suppliers) | 0        | 0       | 0          | 0         | 500              |
  | supply_chain_data_multi_tier | Demo — Large Network (100 products, 500 suppliers)   | 0        | 0       | 0          | 0         | 500              |
  | supply_chain_data_multi_tier | Example — 1P/2M/3S                                   | 0        | 0       | 0          | 0         | 2                |
  | supply_chain_data_multi_tier | Project AA - ver3                                    | 0        | 0       | 0          | 0         | 5                |
  | supply_chain_data_multi_tier | Project AA - version 3                               | 0        | 0       | 0          | 0         | 5                |
  | supply_chain_data_multi_tier | Project TRON - version 2                             | 0        | 0       | 0          | 0         | 599              |
  | supply_chain_data_multi_tier | Test_MTS                                             | 0        | 0       | 0          | 0         | 2                |
  | supply_chain_data_multi_tier | Test_Simulation                                      | 0        | 0       | 0          | 0         | 2                |

- **No empty endpoints.** Either the BOM roots reach the product already, or no project has a level-1 BOM row for the defect to act on — the `bom_level_1_rows` column above says which, and a zero there makes D129 latent rather than absent.
  | project                                              | nodes | nodes_at_many_levels | nodes_in_many_lanes | rows_behind_them | worst_level_spread |
  |------------------------------------------------------|-------|----------------------|---------------------|------------------|--------------------|
  | Aumovio                                              | 439   | 6                    | 373                 | 2208             | 2                  |
  | Demo — Control Unit Supply Network                   | 27    | 14                   | 11                  | 39               | 2                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3826  | 3517                 | 1900                | 15548            | 4                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 3319  | 3281                 | 1900                | 15967            | 4                  |
  | Example — 1P/2M/3S                                   | 7     | 1                    | 3                   | 3                | 2                  |
  | Project AA - ver3                                    | 294   | 261                  | 196                 | 1161             | 2                  |
  | Project AA - version 3                               | 295   | 260                  | 196                 | 1111             | 2                  |
  | Project TRON - version 2                             | 639   | 577                  | 577                 | 1850             | 2                  |
  | Test_MTS                                             | 8     | 3                    | 3                   | 9                | 2                  |
  | Test_Simulation                                      | 8     | 3                    | 3                   | 9                | 2                  |

- **7923 node(s) appear at more than one `level`.** For every one of them the page's node map is written by whichever row the loop reached last — its level, its type, its lane and its colour. The guard meant to prevent that tests a key the map is never keyed by, so it has never fired once. `levelNodeCounts` is incremented in the same unreachable-guard block, which is why the legend counts and the "BOM levels" tile count ROWS rather than nodes: **D128**.
  | project                                              | nodes | supplier_and_customer | supplier_and_material | material_and_product | any_dual_role |
  |------------------------------------------------------|-------|-----------------------|-----------------------|----------------------|---------------|
  | Aumovio                                              | 439   | 0                     | 0                     | 0                    | 0             |
  | Demo — Control Unit Supply Network                   | 24    | 0                     | 0                     | 0                    | 0             |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2925  | 0                     | 0                     | 0                    | 0             |
  | Demo — Large Network (100 products, 500 suppliers)   | 2425  | 0                     | 0                     | 0                    | 0             |
  | Example — 1P/2M/3S                                   | 7     | 0                     | 0                     | 0                    | 0             |
  | Project AA - ver3                                    | 229   | 0                     | 0                     | 0                    | 0             |
  | Project AA - version 3                               | 230   | 0                     | 0                     | 0                    | 0             |
  | Project TRON - version 2                             | 639   | 0                     | 0                     | 0                    | 0             |
  | Test_MTS                                             | 8     | 0                     | 0                     | 0                    | 0             |
  | Test_Simulation                                      | 8     | 0                     | 0                     | 0                    | 0             |

- **0 node(s) hold more than one lane role**, and each one is where the classifiers diverge by construction: `classify_node_type` resolves a supplier-and-material node to `material` by its priority order, `ProductLevelNetwork` resolves it to A or B depending on which row it read last, `ProcessLevelNetwork` resolves it to `supplier` through its `inbound` override, and `MapView`'s binary supplier-else-customer test drops it from the map. Same node, four answers, one screen apart (**D127**).
- 0 are BOTH a supplier and a customer — **D131**: identity is a bare string with no role in it, so the two collapse into one node. 0 are a supplier and a material; 0 are a material and a product, which is the `subassembly` the SQL classifier has no value for and WP 8.1 adds.
  | project                                              | node_list_rows | scd_nodes | scdmt_nodes | scdmt_nodes_untyped | node_list_untyped |
  |------------------------------------------------------|----------------|-----------|-------------|---------------------|-------------------|
  | Project AA - ver3                                    | 294            | 229       | 294         | 0                   | 0                 |
  | Example — 1P/2M/3S                                   | 7              | 7         | 7           | 0                   | 0                 |
  | Aumovio                                              | 439            | 439       | 439         | 0                   | 0                 |
  | Test_Simulation                                      | 8              | 8         | 8           | 0                   | 0                 |
  | Test_MTS                                             | 8              | 8         | 8           | 0                   | 0                 |
  | Project AA - version 3                               | 295            | 230       | 295         | 0                   | 0                 |
  | Project TRON - version 2                             | 639            | 639       | 639         | 0                   | 0                 |
  | Demo — Control Unit Supply Network                   | 27             | 24        | 27          | 0                   | 0                 |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3826           | 2925      | 3826        | 0                   | 0                 |
  | Demo — Large Network (100 products, 500 suppliers)   | 3319           | 2425      | 3319        | 0                   | 0                 |

- **0 multi-tier node(s) have no `node_list` row.** `rebuild_node_list` reads `supply_chain_data` and nothing else, so the deep-tier half of the graph — the half Process-level renders — is outside the one typed projection this repository has. That is **D132**, and it is why WP 8.1's derivation has to read both edge tables before WP 8.3 can make a page read a type instead of guessing one.
- 0 `node_list` row(s) are typed `unknown` or NULL. `classify_node_type` returns `unknown` when a node appears in no lane it recognises, and `ProductLevelNetwork.tsx` defaults an unrecognised group to **Supplier** rather than rendering it as unknown — a value displayed for data that does not carry it, which is T1.
  | scd_rows | scd_group_written | scdmt_rows | scdmt_level_null | scdmt_level_zero | depth_alias_broken |
  |----------|-------------------|------------|------------------|------------------|--------------------|
  | 18760    |                   | 22266      | 0                | 401              | 3332               |

- **Shape measured:** `data_source_group` is GONE, `bom_depth` EXISTS. WP 8.2 drops the first and adds the second, and its migrations deploy on MERGE — so a report taken from a feature branch measures the schema WITHOUT them, and this line says which one this run saw rather than leaving it to be inferred.
- **`data_source_group` is gone, with its contract claim, and that closes D133.** It was written on 0 of 5 445 rows while its sidecar told readers the network pages filter on it. Writing it was the worse of the two outcomes D133 allowed: `data_source` holds three values and a "coarser grouping" of three is not a grouping.
- **0 row(s) carry a NULL `level`** and 401 carry 0. The read path no longer substitutes 0 for a NULL (D134 closed by WP 8.2), so a NULL here now reaches the page as a NULL. **A non-zero count is no longer a defect — it is an unknown depth arriving as unknown**, which is what the column is for.
- **3332 row(s) have `level` different from `bom_depth`.** `level` is supposed to be a deprecated ALIAS carrying the same value. Something wrote one without the other, and every page still reading `level` is reading a value the honest column disagrees with.
- **AND THE ROWS THIS DEPLOY DID NOT FIX ARE THE POINT.** WP 8.2 changed what a combine WRITES, not what is stored: every project still holds the graph its last combine produced, at whatever `level` that writer meant. `Project AA - ver3` needs Combine re-run. Probe 8's histogram is where to check it.

### WP 8.0 — WHICH ETL wrote this graph, and what it invented (D140, D141)
<!-- at 2026-12-23T17:19:49.887Z -->

  | project                                              | bom_table_max_depth | bom_table_depths | lane_bom_levels | lane_inbound_levels |
  |------------------------------------------------------|---------------------|------------------|-----------------|---------------------|
  | Project AA - ver3                                    | 4                   | 5                | 0,1,2,3,4       | 4,5                 |
  | Example — 1P/2M/3S                                   | 0                   | 0                | 1               | 1                   |
  | Aumovio                                              | 0                   | 0                | 1               | 1                   |
  | Test_Simulation                                      | 0                   | 0                | 1               | 2                   |
  | Test_MTS                                             | 0                   | 0                | 1               | 2                   |
  | Project AA - version 3                               | 4                   | 5                | 0,1,2,3,4       | 4,5                 |
  | Project TRON - version 2                             | 0                   | 0                | 1               | 2                   |
  | Demo — Control Unit Supply Network                   | 3                   | 3                | 1,2,3           | 2,3,4               |
  | Demo — Large Network (100 products, 1 000 suppliers) | 4                   | 4                | 1,2,3,4         | 2,3,4,5             |
  | Demo — Large Network (100 products, 500 suppliers)   | 4                   | 4                | 1,2,3,4         | 2,3,4,5             |

- **0 project(s) have a multi-depth BOM whose entire bom lane sits at level 2**, and 5 carry a ladder of several levels. Those are the two ETLs' fingerprints: the SQL RPC writes a LITERAL `2` for every `bom_multi_level` row and the edge function writes `row.level || 1`, so the histogram says which one last ran — and a page reading a fixed echelon ladder is reading a column whose meaning depends on that. **D140**: two live writers, one column, two definitions.
- The `lane_inbound_levels` column is the same story on the other lane. Both writers use a `max BOM depth + 1` shape there, so a material absent from `bom_multi_level` lands at **1** and one at depth 4 lands at **5** — two suppliers, four levels apart, in the same upload. The page's ladder calls the first a material.
  | project                                              | scdmt_root_edges | scd_root_edges | node_list_root | bom_roots |
  |------------------------------------------------------|------------------|----------------|----------------|-----------|
  | Project AA - ver3                                    | 0                | 0              | 0              | 0         |
  | Example — 1P/2M/3S                                   | 0                | 0              | 0              | 0         |
  | Aumovio                                              | 0                | 0              | 0              | 0         |
  | Test_Simulation                                      | 0                | 0              | 0              | 0         |
  | Test_MTS                                             | 0                | 0              | 0              | 0         |
  | Project AA - version 3                               | 0                | 0              | 0              | 0         |
  | Project TRON - version 2                             | 0                | 0              | 0              | 0         |
  | Demo — Control Unit Supply Network                   | 0                | 0              | 0              | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | 0                | 0              | 0              | 0         |
  | Demo — Large Network (100 products, 500 suppliers)   | 0                | 0              | 0              | 0         |

- **No `ROOT` edges.** The substitution is in the live RPC and has produced nothing measurable — either no project has a parentless BOM row (the `bom_roots` column says: 0 across all projects), or the lane predates it. A zero here makes D141 latent, not absent: the `COALESCE` is still what the next parentless row meets.
- 0 `bom_multi_level` row(s) have no parent at all, which is how many finished-product edges the two writers have to get right. The edge function drops them (the demand walk finds no parent, so the child gets no root and the row is never emitted); the RPC points them at `ROOT`. **Neither writes the product** — which is D129, restated against what the data actually shows rather than against the `|| ''` a reader sees first.
  | project                                              | inbound_src | inbound_lane | outbound_src | outbound_lane | bom_src | bom_lane | lane_written                  | inbound_touched               |
  |------------------------------------------------------|-------------|--------------|--------------|---------------|---------|----------|-------------------------------|-------------------------------|
  | Project AA - ver3                                    | 321         | 321          | 1            | 1             | 396     | 396      | 2026-09-29 10:57:50.255426+00 | 2026-07-05 20:22:45.213329+00 |
  | Example — 1P/2M/3S                                   | 3           | 3            | 1            | 1             | 2       | 2        | 2026-07-12 02:00:12.353602+00 | 2026-07-12 02:00:12.167048+00 |
  | Aumovio                                              | 367         | 367          | 6            | 6             | 2202    | 2202     | 2026-09-15 16:55:01.594943+00 | 2026-09-15 16:53:35.539218+00 |
  | Test_Simulation                                      | 4           | 4            | 1            | 1             | 2       | 2        | 2026-09-22 21:32:00.898271+00 | 2026-09-22 21:31:45.555541+00 |
  | Test_MTS                                             | 4           | 4            | 1            | 1             | 2       | 2        | 2026-09-29 09:19:14.027368+00 | 2026-09-29 09:18:55.882156+00 |
  | Project AA - version 3                               | 321         | 321          | 1            | 1             | 396     | 396      | 2026-10-21 12:37:13.064236+00 | 2026-10-12 10:15:11.959859+00 |
  | Project TRON - version 2                             | 635         | 635          | 17           | 17            | 599     | 599      | 2026-10-27 16:23:35.776427+00 | 2026-10-27 16:23:35.776427+00 |
  | Demo — Control Unit Supply Network                   | 11          | 11           | 2            | 2             | 13      | 13       | 2026-11-04 18:18:18.119822+00 | 2026-11-04 18:18:16.594317+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3054        | 3054         | 192          | 192           | 4868    | 4868     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 500 suppliers)   | 3067        | 3067         | 174          | 174           | 4852    | 4852     | 2026-11-12 14:07:04.808871+00 | 2026-11-12 14:07:04.808871+00 |

- Every non-empty inbound lane matches its source row count. That does not make the lane fresh — a same-size edit moves no count — but it removes the largest and cheapest explanation.
- `lane_written` beside `inbound_touched` is the direct comparison. A source touched AFTER the lane was written is a graph derived from data that has since changed, and `project_freshness` is shown on Product-level and on no other network page.

### §15 · WP 7.1 stage 0 — the access surface, from the live database
<!-- at 2026-12-23T17:19:54.223Z -->

  | policies | tables | no_predicate | no_predicate_write | via_guc | via_auth_uid |
  |----------|--------|--------------|--------------------|---------|--------------|
  | 176      | 87     | 52           | 15                 | 55      | 13           |
- **52 of 176** policies refuse nothing: no USING and no
  WITH CHECK, or one that is literally `true`. Those are what makes the product
  work while it runs as `anon`, and stage 3 is what replaces them.
- **55** name the GUC path (`get_current_user_id` /
  `app.current_user_id`) and **13** name `auth.uid()`. The first
  number is the size of what stage 2's re-ordering has to keep working; the
  second is how much of the schema already speaks the language stage 1 issues.
- **Compare all of these with §14's counts from migration history.** A difference
  is not an error in either place — it is a policy or grant that moved outside a
  migration, and it is the reason this stage exists (D43's class).
  | tablename                 | no_predicate_policies | commands       |
  |---------------------------|-----------------------|----------------|
  | ai_models                 | 1                     | SELECT         |
  | ai_providers              | 1                     | SELECT         |
  | analysis_kinds            | 1                     | SELECT         |
  | bom_multi_level           | 2                     | SELECT         |
  | bom_single_level          | 2                     | SELECT         |
  | capabilities              | 1                     | SELECT         |
  | chat_plans                | 1                     | SELECT         |
  | customers                 | 2                     | ALL, SELECT    |
  | dataset_versions          | 1                     | SELECT         |
  | docs_section_releases     | 1                     | SELECT         |
  | experiments               | 1                     | ALL            |
  | external_evidence         | 1                     | SELECT         |
  | inbound_logistics         | 2                     | SELECT         |
  | materials                 | 2                     | ALL, SELECT    |
  | model_validations         | 1                     | SELECT         |
  | outbound_logistics        | 2                     | SELECT         |
  | plan_role_allowances      | 1                     | SELECT         |
  | policy_defaults           | 2                     | SELECT         |
  | policy_overrides          | 2                     | SELECT         |
  | policy_presets            | 1                     | SELECT         |
  | policy_versions           | 3                     | INSERT, SELECT |
  | products                  | 2                     | ALL, SELECT    |
  | project_memory            | 1                     | SELECT         |
  | project_role_capabilities | 1                     | SELECT         |
  | proposals                 | 1                     | SELECT         |
  | recovery_playbooks        | 1                     | SELECT         |
  | risk_data                 | 2                     | SELECT         |
  | role_capabilities         | 1                     | SELECT         |
  | run_item_series           | 2                     | ALL            |
  | run_replications          | 2                     | ALL            |
  | scenarios                 | 2                     | ALL            |
  | sim_engine_builds         | 1                     | SELECT         |
  | sim_engines               | 1                     | SELECT         |
  | simulation_runs           | 2                     | ALL            |
  | suppliers                 | 2                     | ALL, SELECT    |
- **35 table(s).** `governanceEnforcement.test.ts` pins a list of 27 read
  from the migrations; this is the same question asked of production.
- Stage 3 adds ONE restrictive policy per table here. A restrictive policy ANDs
  with whatever is already present, so `DROP POLICY` is an exact undo — which is
  why the plan prefers it to rewriting each permissive policy in place.
  | grantee       | select_on | write_privs | writable_tables |
  |---------------|-----------|-------------|-----------------|
  | anon          | 98        | 293         | 98              |
  | authenticated | 100       | 295         | 99              |
  | service_role  | 103       | 305         | 102             |
- `anon` is the role this product runs as. Its `writable_tables` is what stage 4
  revokes, one table per push, with a read either side.
- A `PUBLIC` row here would be the widest finding on the page: a grant to PUBLIC
  reaches every role including `anon`, and revoking it from `anon` alone would
  change nothing at all.
  | table_name                       | privs                  |
  |----------------------------------|------------------------|
  | admin_org_file_usage             | DELETE, INSERT, UPDATE |
  | ai_budgets                       | DELETE, INSERT, UPDATE |
  | ai_chat_events                   | DELETE, INSERT, UPDATE |
  | ai_model_capabilities            | DELETE, INSERT, UPDATE |
  | ai_models                        | DELETE, INSERT, UPDATE |
  | ai_providers                     | DELETE, INSERT, UPDATE |
  | ai_usage_logs                    | DELETE, INSERT, UPDATE |
  | analysis_kinds                   | DELETE, INSERT, UPDATE |
  | analysis_results                 | DELETE, INSERT, UPDATE |
  | analysis_runs                    | DELETE, INSERT, UPDATE |
  | api_idempotency                  | DELETE, INSERT, UPDATE |
  | api_keys                         | DELETE, INSERT, UPDATE |
  | api_rate_limits                  | DELETE, INSERT, UPDATE |
  | api_request_logs                 | DELETE, INSERT, UPDATE |
  | audit_logs                       | DELETE, INSERT, UPDATE |
  | bom_multi_level                  | DELETE, INSERT, UPDATE |
  | bom_single_level                 | DELETE, INSERT, UPDATE |
  | capabilities                     | DELETE, INSERT, UPDATE |
  | chat_folders                     | DELETE, INSERT, UPDATE |
  | chat_messages                    | DELETE, INSERT, UPDATE |
  | chat_plans                       | DELETE, INSERT, UPDATE |
  | chat_threads                     | DELETE, INSERT, UPDATE |
  | customers                        | DELETE, INSERT, UPDATE |
  | dataset_versions                 | DELETE, UPDATE         |
  | delegation_grants                | DELETE, INSERT, UPDATE |
  | demand_forecasts                 | DELETE, INSERT, UPDATE |
  | disruption_scenario_effects      | DELETE, INSERT, UPDATE |
  | disruption_scenario_profiles     | DELETE, INSERT, UPDATE |
  | disruption_scenario_settings     | DELETE, INSERT, UPDATE |
  | disruption_scenario_targets      | DELETE, INSERT, UPDATE |
  | disruption_scenarios             | DELETE, INSERT, UPDATE |
  | docs_faq                         | DELETE, INSERT, UPDATE |
  | docs_section_releases            | DELETE, INSERT, UPDATE |
  | experiments                      | DELETE, INSERT, UPDATE |
  | external_evidence                | DELETE, INSERT, UPDATE |
  | inbound_logistics                | DELETE, INSERT, UPDATE |
  | ingest_files                     | DELETE, INSERT, UPDATE |
  | ingest_runs                      | DELETE, INSERT, UPDATE |
  | ingest_staged_bom_lines          | DELETE, INSERT, UPDATE |
  | ingest_staged_bom_versions       | DELETE, INSERT, UPDATE |
  | ingest_staged_products           | DELETE, INSERT, UPDATE |
  | ingest_staged_rows               | DELETE, INSERT, UPDATE |
  | materials                        | DELETE, INSERT, UPDATE |
  | model_validation_evidence        | DELETE, INSERT, UPDATE |
  | model_validations                | DELETE, INSERT, UPDATE |
  | multi_tier_supply_chain          | DELETE, INSERT, UPDATE |
  | network_edges                    | DELETE, INSERT, UPDATE |
  | network_nodes                    | DELETE, INSERT, UPDATE |
  | network_summary                  | DELETE, INSERT, UPDATE |
  | node_list                        | DELETE, INSERT, UPDATE |
  | org_capabilities                 | DELETE, INSERT, UPDATE |
  | organization_members             | DELETE, INSERT, UPDATE |
  | organizations                    | DELETE, INSERT, UPDATE |
  | outbound_logistics               | DELETE, INSERT, UPDATE |
  | plan_role_allowances             | DELETE, INSERT, UPDATE |
  | policy_defaults                  | DELETE, INSERT, UPDATE |
  | policy_overrides                 | DELETE, INSERT, UPDATE |
  | policy_presets                   | DELETE, INSERT, UPDATE |
  | policy_versions                  | DELETE, INSERT, UPDATE |
  | products                         | DELETE, INSERT, UPDATE |
  | project_erp_links                | DELETE, INSERT, UPDATE |
  | project_graph_state              | DELETE, INSERT, UPDATE |
  | project_members                  | DELETE, INSERT, UPDATE |
  | project_memory                   | DELETE, INSERT, UPDATE |
  | project_role_capabilities        | DELETE, INSERT, UPDATE |
  | projects                         | DELETE, INSERT, UPDATE |
  | proposals                        | DELETE, INSERT, UPDATE |
  | recovery_playbooks               | DELETE, INSERT, UPDATE |
  | risk_data                        | DELETE, INSERT, UPDATE |
  | role_capabilities                | DELETE, INSERT, UPDATE |
  | run_item_series                  | DELETE, INSERT, UPDATE |
  | run_replications                 | DELETE, INSERT, UPDATE |
  | run_series_orphans               | DELETE, INSERT, UPDATE |
  | run_usage                        | DELETE, INSERT, UPDATE |
  | sc_edges                         | DELETE, INSERT, UPDATE |
  | sc_nodes                         | DELETE, INSERT, UPDATE |
  | scenario_templates               | DELETE, INSERT, UPDATE |
  | scenarios                        | DELETE, INSERT, UPDATE |
  | sim_engine_builds                | DELETE, INSERT, UPDATE |
  | sim_engines                      | DELETE, INSERT, UPDATE |
  | simulation_cache                 | DELETE, INSERT, UPDATE |
  | simulation_job_magnitudes        | DELETE, INSERT, UPDATE |
  | simulation_jobs                  | DELETE, INSERT, UPDATE |
  | simulation_performance_metrics   | DELETE, INSERT, UPDATE |
  | simulation_result_scenarios      | DELETE, INSERT, UPDATE |
  | simulation_results               | DELETE, INSERT, UPDATE |
  | simulation_results_with_settings | DELETE, INSERT, UPDATE |
  | simulation_runs                  | DELETE, INSERT, UPDATE |
  | suppliers                        | DELETE, INSERT, UPDATE |
  | supply_chain_data                | DELETE, INSERT, UPDATE |
  | supply_chain_data_multi_tier     | DELETE, INSERT, UPDATE |
  | surrogate_training_runs          | DELETE, INSERT, UPDATE |
  | tier2_suppliers                  | DELETE, INSERT, UPDATE |
  | tier3_suppliers                  | DELETE, INSERT, UPDATE |
  | user_ai_permissions              | DELETE, INSERT, UPDATE |
  | user_capabilities                | DELETE, INSERT, UPDATE |
  | user_files                       | DELETE, INSERT, UPDATE |
  | v_admin_user_usage               | DELETE, INSERT, UPDATE |
- **98 table(s).** §14 counts 7 from migration history; a difference here
  changes stage 4's size and is the kind of thing only a live read can say.
  | auth_users | approved_users | approved_with_matching_auth_row |
  |------------|----------------|---------------------------------|
  | 1          | 28             | 0                               |
- **0 of 28** approved users have a matching `auth.users` row (`auth.users`
  holds 1). Where they do not, stage 1 cannot simply mint a session for the
  existing uuid — it has to create the auth identity first, which is a larger
  change than the plan's stage 1 describes and must be re-planned before stage 2.
  | granted_to         | policies | tables |
  |--------------------|----------|--------|
  | public             | 108      | 55     |
  | authenticated      | 37       | 25     |
  | anon,authenticated | 31       | 29     |
- **No policy is granted to `anon` alone**, so switching a request from `anon` to
  `authenticated` takes no policy away from it. Stage 1 is safe on this axis.
- A `public` row is the benign case: `TO public` covers every role, so the role
  change is invisible to it.
  (no rows)
- **None.** Every privilege `anon` holds, `authenticated` holds too, so the role
  change stage 1 causes cannot produce a permission error before RLS is reached.

**RLS on, every write policy has a predicate** — 47 table(s)

  ai_budgets, ai_models, ai_providers, api_rate_limits, bom_multi_level, bom_single_level, capabilities, demand_forecasts, disruption_scenario_effects, disruption_scenario_profiles, disruption_scenario_settings, disruption_scenario_targets, disruption_scenarios, inbound_logistics, ingest_files, ingest_runs, ingest_staged_bom_lines, ingest_staged_bom_versions, ingest_staged_products, ingest_staged_rows, multi_tier_supply_chain, network_edges, network_nodes, network_summary, node_list, org_capabilities, organization_members, organizations, outbound_logistics, policy_defaults, policy_overrides, policy_presets, project_erp_links, projects, recovery_playbooks, role_capabilities, simulation_cache, simulation_job_magnitudes, simulation_jobs, simulation_performance_metrics, simulation_results, supply_chain_data, supply_chain_data_multi_tier, tier2_suppliers, tier3_suppliers, user_ai_permissions, user_capabilities

**RLS on, NO write policy — denied today** — 34 table(s)

  ai_chat_events, ai_model_capabilities, ai_usage_logs, analysis_kinds, analysis_results, analysis_runs, api_idempotency, api_keys, api_request_logs, audit_logs, chat_folders, chat_messages, chat_plans, chat_threads, dataset_versions, delegation_grants, docs_faq, docs_section_releases, external_evidence, model_validation_evidence, model_validations, plan_role_allowances, project_graph_state, project_members, project_memory, project_role_capabilities, proposals, risk_data, run_series_orphans, run_usage, scenario_templates, sim_engine_builds, sim_engines, user_files

**RLS on, a write policy that refuses nothing** — 10 table(s)

  customers, experiments, materials, policy_versions, products, run_item_series, run_replications, scenarios, simulation_runs, suppliers

**view (grant only; RLS lives on the base table)** — 7 table(s)

  admin_org_file_usage, sc_edges, sc_nodes, simulation_result_scenarios, simulation_results_with_settings, surrogate_training_runs, v_admin_user_usage

- **10 table(s) are genuinely writable by an anonymous caller today.** That is the
  number stages 3 and 4 are sized by — not the 86 grants (most are held behind a
  policy that refuses the write) and not the 16 open write policies (some sit on
  tables `anon` cannot reach anyway).
- A row reading `RLS OFF` is the sharpest case in this report: there is no policy to
  add a restrictive clause to, so stage 3's mechanism does not apply and the only
  fix is the grant. Those tables belong at the FRONT of stage 4, not in its middle.
- `denied today` is the benign large group: the grant exists and RLS refuses every
  write for want of a permissive policy, which is why revoking is tidying rather
  than repair.
  | constraint_name                          | table_name         | columns           |
  |------------------------------------------|--------------------|-------------------|
  | experiments_created_by_fkey              | experiments        | created_by        |
  | policy_presets_owner_id_fkey             | policy_presets     | owner_id          |
  | project_erp_links_linked_by_user_id_fkey | project_erp_links  | linked_by_user_id |
  | recovery_playbooks_created_by_fkey       | recovery_playbooks | created_by        |
  | scenarios_created_by_fkey                | scenarios          | created_by        |
  | simulation_runs_created_by_fkey          | simulation_runs    | created_by        |
- **6 key(s)**. Expected **6** since `20260919000012` re-keyed
  `ingest_runs`' two actor columns to `approved_users` (D156); the artifact records
  seven, and the one it is still wrong about is `policy_versions.created_by`, dropped
  in June and not followed by the introspector (D157).
  A difference is a defect in the artifact, not in the database (D49/D52's class):
  a constraint dropped by a later `ALTER TABLE` that the introspector did not
  follow, and therefore a foreign key this repository believes in and production
  does not — or the reverse, which is worse.
- **`ingest_runs` is NOT in this list**, so its actor columns take an
  `approved_users` id without complaint and the landing path is not blocked by
  this. Then the artifact is wrong about it, which is its own finding.
  (no rows)

**The predicates each one must still have afterwards:**

- **0 policy/policies.** Each becomes `ALTER POLICY <name> ON <table>
  TO anon, authenticated\` — additive, since a policy gaining a role takes none
  away, and revertible by the same statement with `TO anon`.
- **This must land BEFORE stage 1 issues a session.** Until it does, every one of
  these reads is available to an anonymous caller and refused to an authenticated
  one, which is the inversion nothing in §14 had pointed at (D155).

### Audit 2026-09-22 · WP 1 — the shape, before anything moves (F-01…F-37)
<!-- at 2026-12-23T17:20:08.767Z -->

**Q5 · F-18 — which engine produced the stored runs** (every status):
  | code_version             | status | runs | claiming_reps | first_seen | last_seen  |
  |--------------------------|--------|------|---------------|------------|------------|
  | scsim-0.8.0+614aa934e872 | done   | 137  | 137           | 2026-10-11 | 2026-10-20 |
  | scsim-0.8.3+a9b1181753c3 | done   | 32   | 32            | 2026-11-09 | 2026-12-03 |
  | scsim-0.8.1+6483d4e3f6f6 | done   | 17   | 17            | 2026-10-21 | 2026-10-27 |
  | scsim-0.8.1+d5de1f446e99 | done   | 4    | 4             | 2026-10-27 | 2026-10-27 |
  | scsim-0.8.3+3a5c01d64236 | done   | 4    | 4             | 2026-10-28 | 2026-11-04 |
  | scsim-0.2.1              | done   | 3    | 3             | 2026-07-12 | 2026-07-12 |
  | scsim-0.8.1+84cc3f4faaa9 | done   | 2    | 2             | 2026-10-21 | 2026-10-21 |
  | scsim-0.6.1              | done   | 1    | 1             | 2026-10-03 | 2026-10-03 |

**Q6 · F-18 — `rep_count_done` against the replication rows that exist:**
  | code_version             | status | runs | count_disagrees | claims_over_empty | claimed | persisted |
  |--------------------------|--------|------|-----------------|-------------------|---------|-----------|
  | scsim-0.8.0+614aa934e872 | done   | 137  | 0               | 0                 | 2549    | 2549      |
  | scsim-0.8.3+a9b1181753c3 | done   | 32   | 0               | 0                 | 1181    | 1181      |
  | scsim-0.8.1+6483d4e3f6f6 | done   | 17   | 0               | 0                 | 925     | 925       |
  | scsim-0.8.1+d5de1f446e99 | done   | 4    | 0               | 0                 | 31      | 31        |
  | scsim-0.8.3+3a5c01d64236 | done   | 4    | 0               | 0                 | 40      | 40        |
  | scsim-0.2.1              | done   | 3    | 3               | 3                 | 13      | 0         |
  | scsim-0.8.1+84cc3f4faaa9 | done   | 2    | 0               | 0                 | 20      | 20        |
  | scsim-0.6.1              | done   | 1    | 0               | 0                 | 1       | 1         |

**Q2 · F-04 — replications whose `pre_disruption_fill_rate` is exactly 1.0**
(the substituted value when `pre` is empty; a genuine perfect pre-window is also
1.0, so Q1 below is what separates the two):
  | runs_with_baseline | reps_with_baseline | reps_at_exactly_1 | runs_touched |
  |--------------------|--------------------|-------------------|--------------|
  | 75                 | 1893               | 257               | 46           |

**Q3 · F-05 — TTR/TTS values, and how many sit at the censoring sentinel**
(the engine window is 52 weeks, so a value ≥ 52 is "never recovered"):
  | runs | reps | ttr_at_window | tts_at_window | ttr_zero | mean_ttr | max_ttr |
  |------|------|---------------|---------------|----------|----------|---------|
  | 50   | 615  | 0             | 0             | 188      | 8.74     | 41.0    |

**Q1 · F-03 — scheduled disruptions whose mapped start week is inside the warm-up:**
  | done_runs_with_disruptions | disruptions | start_in_detected_warmup | runs_affected | min_t_w | max_t_w | mean_t_w |
  |----------------------------|-------------|--------------------------|---------------|---------|---------|----------|
  | 91                         | 91          | 15                       | 15            | 0       | 50      | 15.7     |
  | scenarios_with_disruptions | disruptions | still_the_default | start_inside_authored_warmup | shorter_than_one_tick |
  |----------------------------|-------------|-------------------|------------------------------|-----------------------|
  | 82                         | 82          | 0                 | 4                            | 0                     |

**Q4 · F-06/F-07/F-30 — run states that should not exist:**
  | running_over_2h | queued_over_2h | failed_or_cancelled_with_reps | cancelled | done_mentioning_cancel | total |
  |-----------------|----------------|-------------------------------|-----------|------------------------|-------|
  | 0               | 0              | 0                             | 0         | 0                      | 200   |

**Q7 · F-19(a) — runs dispatched with the gate skipped:**
  | runs | gate_skipped_runs | projects |
  |------|-------------------|----------|
  | 200  | 0                 | 0        |

**Q8 · F-19(b) — the largest project per gate table against the 50 000-row ceiling:**
  | t                  | largest_project_rows | projects_over |
  |--------------------|----------------------|---------------|
  | bom_multi_level    | 4868                 | 0             |
  | bom_single_level   | 2202                 | 0             |
  | inbound_logistics  | 3067                 | 0             |
  | materials          | 1800                 | 0             |
  | outbound_logistics | 192                  | 0             |

**Q9/Q10 · F-09 — `node_list.echelon` in production, beside the legacy `node_type`:**
  | echelon     | node_type | nodes | projects |
  |-------------|-----------|-------|----------|
  | material    | material  | 4933  | 10       |
  | subassembly | material  | 1928  | 5        |
  | supplier    | supplier  | 1713  | 10       |
  | product     | product   | 229   | 10       |
  | customer    | customer  | 59    | 10       |
  | data_source | edges | bom_depth_null | level_ne_depth | distinct_levels | min_level | max_level |
  |-------------|-------|----------------|----------------|-----------------|-----------|-----------|
  | bom         | 13729 | 2601           | 2601           | 5               | 0         | 4         |
  | inbound     | 8140  | 723            | 723            | 5               | 1         | 5         |
  | outbound    | 397   | 8              | 8              | 1               | 0         | 0         |

**Q11 · F-21 — `materials.holding_cost_pct`: fraction or percent?** (`project_map` multiplies by 100 and clamps to [5, 50])
  | rows_set | projects | looks_like_a_percent | below_clamp_floor | above_clamp_ceiling | min | max |
  |----------|----------|----------------------|-------------------|---------------------|-----|-----|
  | 3612     | 4        | 0                    | 0                 | 0                   | 0.2 | 0.2 |

**Q12 · F-11 — runs that carry no binding of their own:**
  | runs_without_hash | runs_without_dsv | total |
  |-------------------|------------------|-------|
  | 0                 | 0                | 200   |

**Q14 · F-01 — every `ingest_runs` row by source, ever:**
  | source_kind | runs | first      | last       |
  |-------------|------|------------|------------|
  | csv         | 57   | 2026-09-22 | 2026-11-06 |

**Q15 · F-15 — rows whose project no longer exists** (every table with a `project_id` column):
  | t                            | orphans |
  |------------------------------|---------|
  | supply_chain_data_multi_tier | 751     |
  | ai_chat_events               | 219     |
  | ai_usage_logs                | 60      |
  | disruption_scenarios         | 2       |
  | simulation_results           | 2       |
- 56 table(s) swept; 5 hold orphaned rows.

**F-16 · open question 1 — edge functions deployed in production** (Management API, GET):
  | slug                              | version | status | verify_jwt | updated_at |
  |-----------------------------------|---------|--------|------------|------------|
  | agent-apply                       | 256     | ACTIVE | false      | 2026-12-23 |
  | api                               | 249     | ACTIVE | false      | 2026-12-23 |
  | calculate                         | 278     | ACTIVE | false      | 2025-08-25 |
  | calculate-network-science-metrics | 233     | ACTIVE | true       | 2026-12-23 |
  | calculate-node-prominence         | 326     | ACTIVE | false      | 2026-12-23 |
  | combine-project                   | 360     | ACTIVE | true       | 2026-12-23 |
  | combine-project-into-supply-chain | 319     | ACTIVE | true       | 2026-03-17 |
  | delete-project                    | 358     | ACTIVE | true       | 2026-12-23 |
  | delete-simulation-job             | 219     | ACTIVE | false      | 2026-03-17 |
  | external-simulation-processor     | 232     | ACTIVE | false      | 2026-03-17 |
  | geocode-locations                 | 410     | ACTIVE | true       | 2026-12-23 |
  | get-mapbox-token                  | 401     | ACTIVE | false      | 2026-03-17 |
  | get-multi-tier-network-data       | 277     | ACTIVE | true       | 2026-03-17 |
  | ingest-bom-multi-level            | 337     | ACTIVE | true       | 2026-03-17 |
  | ingest-file                       | 142     | ACTIVE | true       | 2026-12-23 |
  | ingest-inbound-logistics          | 335     | ACTIVE | true       | 2026-03-17 |
  | ingest-outbound-logistics         | 339     | ACTIVE | true       | 2026-03-17 |
  | predict-critical-nodes            | 537     | ACTIVE | true       | 2026-12-23 |
  | project-ai-chat                   | 349     | ACTIVE | false      | 2026-12-23 |
  | project-ai-health                 | 315     | ACTIVE | false      | 2026-12-23 |
  | report-render                     | 241     | ACTIVE | false      | 2026-12-23 |
  | session-mint                      | 148     | ACTIVE | false      | 2026-12-23 |
  | sim-command                       | 273     | ACTIVE | true       | 2026-12-23 |
  | simulation-availability-checker   | 238     | ACTIVE | false      | 2026-03-17 |
  | simulation-cache-manager          | 247     | ACTIVE | false      | 2026-03-17 |
  | simulation-runner                 | 247     | ACTIVE | false      | 2026-03-17 |
  | simulation-status                 | 247     | ACTIVE | false      | 2026-03-17 |
  | test-prominence                   | 349     | ACTIVE | false      | 2026-03-17 |
- `erp-sync-orbit-mrp` (registered as not deployed): absent
- `get-mapbox-token` (registered as not deployed): **A BUILD IS LIVE** — the register is wrong about the product
- `ingest-bom-multi-level` (registered as not deployed): **A BUILD IS LIVE** — the register is wrong about the product
- `ingest-inbound-logistics` (registered as not deployed): **A BUILD IS LIVE** — the register is wrong about the product
- `ingest-outbound-logistics` (registered as not deployed): **A BUILD IS LIVE** — the register is wrong about the product

### §15 · the project measured
<!-- at 2026-12-23T17:20:34.346Z -->

- `project_id` = `6c594fe2-1a50-4dbc-b730-0ac1f50a6d57` — **Demo — Large Network (100 products, 500 suppliers)** — chosen because it has the most inbound_logistics rows (3067).

### §15 · D8 — blank / untrimmed / case-variant ids
<!-- at 2026-12-23T17:20:34.346Z -->

  | offending_rows | blank_supplier | blank_material | untrimmed_supplier | untrimmed_material |
  |----------------|----------------|----------------|--------------------|--------------------|
  | 0              | 0              | 0              | 0                  | 0                  |
- **0** normalized material ids carry more than one spelling.

### §15 · D6 — field-shift signature from an unquoted comma
<!-- at 2026-12-23T17:20:37.048Z -->

  | rows_with_quote_char |
  |----------------------|
  | 0                    |
- No row carries the field-shift signature. D6 is unexercised here — it is a parser defect, not a data defect, and WP 3.2 still owns it.

### §15 · D7 — blank numerics that passed validation
<!-- at 2026-12-23T17:20:38.617Z -->

  | null_volume | null_lead_time | null_price | nonpositive_price | total |
  |-------------|----------------|------------|-------------------|-------|
  | 0           | 0              | 0          | 0                 | 3067  |

### §15 · D5 — duplicate arcs (WP 3.3's before number)
<!-- at 2026-12-23T17:20:39.956Z -->

  | duplicated_groups | surplus_rows | worst_group |
  |-------------------|--------------|-------------|
  | 0                 | 0            | 0           |

Against `inbound_logistics`'s `natural_key_intended` (`project_id + plant_name + supplier_id + material_id`) — this is the number WP 3.3's `CREATE UNIQUE INDEX` has to survive:
  | duplicated_keys | rows_the_unique_index_would_reject | worst_key |
  |-----------------|------------------------------------|-----------|
  | 0               | 0                                  | 0         |

### §15 · D2 / D10 — mixed and unrecognized `time_unit`
<!-- at 2026-12-23T17:20:42.629Z -->

  | materials_with_mixed_units |
  |----------------------------|
  | 0                          |
- No material mixes time units in this project, so `sourcing_ratio` is at least internally comparable here.
- **0** distinct token(s) fall outside the recognized set and are silently read as weekly.

### §15 · D3 — `plant_name` drift between arcs and BOM
<!-- at 2026-12-23T17:20:45.312Z -->

  | orphan_plants | affected_arcs |
  |---------------|---------------|
  | 0             | 0             |

### §15 · D2 / D3 headline — rows that reached the grid weighted 0
<!-- at 2026-12-23T17:20:46.658Z -->

  | data_source | total | zero_weighted |
  |-------------|-------|---------------|
  | bom         | 3674  | 0             |
  | inbound     | 3067  | 0             |
  | outbound    | 174   | 0             |
  | materials_off_one |
  |-------------------|
  | 0                 |

### §15 · masters missing for multi-level BOM materials
<!-- at 2026-12-23T17:20:50.237Z -->

  | materials_without_master |
  |--------------------------|
  | 894                      |

### §15 · D17 — suppliers the grid renders as capacity 0
<!-- at 2026-12-23T17:20:51.763Z -->

  | shown_as_zero_but_unlimited | total |
  |-----------------------------|-------|
  | 0                           | 500   |

### §15 · D1 — auto-seeded zero safety stock
<!-- at 2026-12-23T17:20:53.098Z -->

  | zero_safety_stock_patches |
  |---------------------------|
  | 338                       |
- Project-scoped filtering is deliberately omitted: WP 0.1 closed the WRITE path, so the question is whether any seeded zeros survive anywhere.

### §15 · D3 / D4 — the two adopted-or-dropped tables, each against its own expectation
<!-- at 2026-12-23T17:20:54.488Z -->

- `risk_data` is present, which is CORRECT: WP 1.4 adopted it (`20260915000003_risk_data.sql`) and it is in the contract.
- `product_code_map` is gone, which is CORRECT: WP 3.0 dropped it (0 rows, no writer had ever existed).

### §15 · D175 follow-up — where each project's materials live, per source
<!-- at 2026-12-23T17:20:55.828Z -->


**(D175a) distinct material ids per source per project** — the Supplier grid renders `scd_inbound` lanes; D175 adds `bom_multi` leaves/intermediates and `master`; nothing renders a `bom_single`-only id:
  | project                                              | master | bom_single | bom_multi | inbound | scd_inbound |
  |------------------------------------------------------|--------|------------|-----------|---------|-------------|
  | Aumovio                                              | 367    | 367        | 0         | 367     | 367         |
  | Demo — Control Unit Supply Network                   | 10     | 0          | 13        | 10      | 10          |
  | Demo — Large Network (100 products, 1 000 suppliers) | 1800   | 0          | 2701      | 1800    | 1800        |
  | Demo — Large Network (100 products, 500 suppliers)   | 1800   | 0          | 2694      | 1800    | 1800        |
  | Example — 1P/2M/3S                                   | 2      | 2          | 0         | 2       | 2           |
  | Project AA - ver3                                    | 195    | 0          | 260       | 195     | 195         |
  | Project AA - version 3                               | 195    | 0          | 260       | 195     | 195         |
  | Project TRON - version 2                             | 560    | 560        | 0         | 560     | 560         |
  | Test_MTS                                             | 2      | 2          | 0         | 2       | 2           |
  | Test_Simulation                                      | 2      | 2          | 0         | 2       | 2           |

**(D175b) every material id in every SMALL project (≤ 30 ids), and which source knows it** — an id with every visibility column false except `bom_single` is invisible on the Supplier stage even after D175; an id with `is_product` true belongs to the Focal-plant stage instead:
  | project                            | material    | master | bom_single | bom_multi | lane  | scd_inbound | is_product |
  |------------------------------------|-------------|--------|------------|-----------|-------|-------------|------------|
  | Demo — Control Unit Supply Network | A-BOARD     | false  | false      | true      | false | false       | false      |
  | Demo — Control Unit Supply Network | A-ELEC      | false  | false      | true      | false | false       | false      |
  | Demo — Control Unit Supply Network | A-HOUSING   | false  | false      | true      | false | false       | false      |
  | Demo — Control Unit Supply Network | M-CAP       | true   | false      | true      | true  | true        | false      |
  | Demo — Control Unit Supply Network | M-CONNECTOR | true   | false      | true      | true  | true        | false      |
  | Demo — Control Unit Supply Network | M-HARNESS   | true   | false      | true      | true  | true        | false      |
  | Demo — Control Unit Supply Network | M-LABEL     | true   | false      | true      | true  | true        | false      |
  | Demo — Control Unit Supply Network | M-MCU       | true   | false      | true      | true  | true        | false      |
  | Demo — Control Unit Supply Network | M-PCB       | true   | false      | true      | true  | true        | false      |
  | Demo — Control Unit Supply Network | M-SCREW     | true   | false      | true      | true  | true        | false      |
  | Demo — Control Unit Supply Network | M-SEAL      | true   | false      | true      | true  | true        | false      |
  | Demo — Control Unit Supply Network | M-SENSOR    | true   | false      | true      | true  | true        | false      |
  | Demo — Control Unit Supply Network | M-SHELL     | true   | false      | true      | true  | true        | false      |
  | Example — 1P/2M/3S                 | M1          | true   | true       | false     | true  | true        | false      |
  | Example — 1P/2M/3S                 | M2          | true   | true       | false     | true  | true        | false      |
  | Test_MTS                           | M001        | true   | true       | false     | true  | true        | false      |
  | Test_MTS                           | M002        | true   | true       | false     | true  | true        | false      |
  | Test_Simulation                    | M001        | true   | true       | false     | true  | true        | false      |
  | Test_Simulation                    | M002        | true   | true       | false     | true  | true        | false      |

### §15 · BOM usability Phase 1 — the multi-level BOMs production actually holds
<!-- at 2026-12-23T17:21:03.024Z -->

Every project with `bom_multi_level` rows. Vocabulary: **top parent** = a parent that is nobody's child (the engine's roots); **demanded** = a product with outbound volume (the derivation's and the tree's roots); **leaf** = a child that is nobody's parent (what the engine buys); **intermediate** = a child that is also a parent (a sub-assembly).

**(B1) shape per project** — `pairs_on_2plus_rows`: the same child→parent pair on several rows (different `level`), which BOTH the engine and the derivation count once per row:
  | project                                              | bom_rows | plants | blank_parent_rows | root_rows_naming_a_product | self_rows | pairs_on_2plus_rows | edges | nodes | top_parents | top_demanded | demanded | demanded_not_a_bom_parent | demanded_and_consumed | intermediates | intermediates_in_product_master | leaves | bom_updated                   |
  |------------------------------------------------------|----------|--------|-------------------|----------------------------|-----------|---------------------|-------|-------|-------------|--------------|----------|---------------------------|-----------------------|---------------|---------------------------------|--------|-------------------------------|
  | Demo — Control Unit Supply Network                   | 13       | 1      | 0                 | 0                          | 0         | 0                   | 13    | 14    | 1           | 1            | 1        | 0                         | 0                     | 3             | 0                               | 10     | 2026-11-04 18:18:15.68349+00  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 4868     | 1      | 0                 | 0                          | 0         | 0                   | 4868  | 2801  | 100         | 100          | 100      | 0                         | 0                     | 901           | 0                               | 1800   | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 500 suppliers)   | 4852     | 1      | 0                 | 0                          | 0         | 0                   | 4852  | 2794  | 100         | 100          | 100      | 0                         | 0                     | 894           | 0                               | 1800   | 2026-11-12 14:07:04.808871+00 |
  | Project AA - ver3                                    | 396      | 1      | 0                 | 0                          | 0         | 0                   | 396   | 261   | 1           | 1            | 1        | 0                         | 0                     | 65            | 0                               | 195    | 2025-09-18 23:22:43.342353+00 |
  | Project AA - version 3                               | 396      | 1      | 0                 | 0                          | 0         | 0                   | 396   | 261   | 1           | 1            | 1        | 0                         | 0                     | 65            | 0                               | 195    | 2026-10-09 08:44:45.099603+00 |

**(B2) rows per uploaded `level`** — a NULL or zero rate is read as 1.0 by the engine (`_num(rate) or 1.0`) and as 0 by the derivation (`COALESCE(rate, 0)`):
  | project                                              | level | rows | children | parents | blank_parent | rate_null | rate_zero | rate_not_1 | rate_min | rate_max |
  |------------------------------------------------------|-------|------|----------|---------|--------------|-----------|-----------|------------|----------|----------|
  | Demo — Control Unit Supply Network                   | 1     | 4    | 4        | 1       | 0            | 0         | 0         | 0          | 1        | 1        |
  | Demo — Control Unit Supply Network                   | 2     | 6    | 6        | 2       | 0            | 0         | 0         | 2          | 1        | 6        |
  | Demo — Control Unit Supply Network                   | 3     | 3    | 3        | 1       | 0            | 0         | 0         | 0          | 1        | 1        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 1     | 500  | 488      | 100     | 0            | 0         | 0         | 197        | 1        | 6        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | 1625 | 1279     | 300     | 0            | 0         | 0         | 822        | 1        | 6        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3     | 2242 | 1417     | 456     | 0            | 0         | 0         | 1229       | 1        | 6        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 4     | 501  | 431      | 145     | 0            | 0         | 0         | 298        | 1        | 6        |
  | Demo — Large Network (100 products, 500 suppliers)   | 1     | 500  | 488      | 100     | 0            | 0         | 0         | 206        | 1        | 6        |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | 1685 | 1328     | 300     | 0            | 0         | 0         | 861        | 1        | 6        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | 2218 | 1397     | 464     | 0            | 0         | 0         | 1233       | 1        | 6        |
  | Demo — Large Network (100 products, 500 suppliers)   | 4     | 449  | 395      | 130     | 0            | 0         | 0         | 260        | 1        | 6        |
  | Project AA - ver3                                    | 0     | 2    | 2        | 1       | 0            | 0         | 0         | 0          | 1        | 1        |
  | Project AA - ver3                                    | 1     | 5    | 5        | 2       | 0            | 0         | 0         | 0          | 1        | 1        |
  | Project AA - ver3                                    | 2     | 29   | 29       | 5       | 0            | 0         | 0         | 0          | 1        | 1        |
  | Project AA - ver3                                    | 3     | 45   | 45       | 29      | 0            | 0         | 0         | 0          | 1        | 1        |
  | Project AA - ver3                                    | 4     | 315  | 179      | 29      | 0            | 0         | 0         | 154        | 1        | 392      |
  | Project AA - version 3                               | 0     | 2    | 2        | 1       | 0            | 0         | 0         | 0          | 1        | 1        |
  | Project AA - version 3                               | 1     | 5    | 5        | 2       | 0            | 0         | 0         | 0          | 1        | 1        |
  | Project AA - version 3                               | 2     | 29   | 29       | 5       | 0            | 0         | 0         | 0          | 1        | 1        |
  | Project AA - version 3                               | 3     | 45   | 45       | 29      | 0            | 0         | 0         | 0          | 1        | 1        |
  | Project AA - version 3                               | 4     | 315  | 179      | 29      | 0            | 0         | 0         | 154        | 1        | 392      |

**(B3) does the uploaded `level` agree with the edges?** — a tree can indent by path depth or by `level`; this says whether the two ever differ:
  | project                                              | edge_rows_parent_has_no_row | edge_rows_level_not_parent_plus_1 | children_on_2plus_levels | min_level_under_top | max_level_under_top |
  |------------------------------------------------------|-----------------------------|-----------------------------------|--------------------------|---------------------|---------------------|
  | Demo — Control Unit Supply Network                   | 4                           | 0                                 | 0                        | 1                   | 1                   |
  | Demo — Large Network (100 products, 1 000 suppliers) | 500                         | 0                                 | 697                      | 1                   | 1                   |
  | Demo — Large Network (100 products, 500 suppliers)   | 500                         | 0                                 | 700                      | 1                   | 1                   |
  | Project AA - ver3                                    | 2                           | 0                                 | 0                        | 0                   | 0                   |
  | Project AA - version 3                               | 2                           | 0                                 | 0                        | 0                   | 0                   |

**(B4) fan-out — distinct children per parent:**
  | project                                              | parent_kind  | parents | min_children | median | p90 | max_children |
  |------------------------------------------------------|--------------|---------|--------------|--------|-----|--------------|
  | Demo — Control Unit Supply Network                   | top parent   | 1       | 4            | 4      | 4   | 4            |
  | Demo — Control Unit Supply Network                   | intermediate | 3       | 3            | 3      | 3   | 3            |
  | Demo — Large Network (100 products, 1 000 suppliers) | top parent   | 100     | 5            | 5      | 5   | 5            |
  | Demo — Large Network (100 products, 1 000 suppliers) | intermediate | 901     | 3            | 5      | 6   | 7            |
  | Demo — Large Network (100 products, 500 suppliers)   | top parent   | 100     | 5            | 5      | 5   | 5            |
  | Demo — Large Network (100 products, 500 suppliers)   | intermediate | 894     | 3            | 5      | 7   | 7            |
  | Project AA - ver3                                    | top parent   | 1       | 2            | 2      | 2   | 2            |
  | Project AA - ver3                                    | intermediate | 65      | 1            | 2      | 15  | 36           |
  | Project AA - version 3                               | top parent   | 1       | 2            | 2      | 2   | 2            |
  | Project AA - version 3                               | intermediate | 65      | 1            | 2      | 15  | 36           |

**(B5) where-used — distinct parents per child.** An intermediate under 2+ parents repeats its WHOLE subtree in a path-expanded tree:
  | project                                              | child_kind   | children | one_parent | two | three_to_five | six_plus | max_parents |
  |------------------------------------------------------|--------------|----------|------------|-----|---------------|----------|-------------|
  | Demo — Control Unit Supply Network                   | intermediate | 3        | 3          | 0   | 0             | 0        | 1           |
  | Demo — Control Unit Supply Network                   | leaf         | 10       | 10         | 0   | 0             | 0        | 1           |
  | Demo — Large Network (100 products, 1 000 suppliers) | intermediate | 901      | 901        | 0   | 0             | 0        | 1           |
  | Demo — Large Network (100 products, 1 000 suppliers) | leaf         | 1800     | 888        | 448 | 345           | 119      | 17          |
  | Demo — Large Network (100 products, 500 suppliers)   | intermediate | 894      | 894        | 0   | 0             | 0        | 1           |
  | Demo — Large Network (100 products, 500 suppliers)   | leaf         | 1800     | 912        | 430 | 327           | 131      | 16          |
  | Project AA - ver3                                    | intermediate | 65       | 65         | 0   | 0             | 0        | 1           |
  | Project AA - ver3                                    | leaf         | 195      | 146        | 21  | 21            | 7        | 15          |
  | Project AA - version 3                               | intermediate | 65       | 65         | 0   | 0             | 0        | 1           |
  | Project AA - version 3                               | leaf         | 195      | 146        | 21  | 21            | 7        | 15          |

**(B6) sourcing.** `leaves_no_lane` is what the engine refuses a run over (`materials with no supplier link`); `intermediates_with_lane` are BOUGHT sub-assemblies whose lanes the engine's flatten walks straight past. The four `grid_*` columns re-derive the Supplier grid's line classes from `useStageRows` rules (lanes · unassigned · made in-house · not in BOM) as a cross-check on the `N/N lines` the page prints:
  | project                                              | leaves_with_lane | leaves_no_lane | intermediates_with_lane | top_with_lane | lane_materials_not_in_bom | leaf_1_sup | leaf_2_sup | leaf_3plus_sup | max_sups | grid_lane_lines | grid_unassigned_lines | grid_in_house_lines | grid_not_in_bom_lines |
  |------------------------------------------------------|------------------|----------------|-------------------------|---------------|---------------------------|------------|------------|----------------|----------|-----------------|-----------------------|---------------------|-----------------------|
  | Demo — Control Unit Supply Network                   | 10               | 0              | 0                       | 0             | 0                         | 9          | 1          | 0              | 2        | 11              | 0                     | 3                   | 0                     |
  | Demo — Large Network (100 products, 1 000 suppliers) | 1800             | 0              | 0                       | 0             | 0                         | 820        | 706        | 274            | 3        | 3054            | 0                     | 901                 | 0                     |
  | Demo — Large Network (100 products, 500 suppliers)   | 1800             | 0              | 0                       | 0             | 0                         | 795        | 743        | 262            | 3        | 3067            | 0                     | 894                 | 0                     |
  | Project AA - ver3                                    | 195              | 0              | 0                       | 0             | 0                         | 160        | 7          | 28             | 10       | 321             | 0                     | 65                  | 0                     |
  | Project AA - version 3                               | 195              | 0              | 0                       | 0             | 0                         | 160        | 7          | 28             | 10       | 321             | 0                     | 65                  | 0                     |

**(B7) the tree as the Supplier stage builds it** (demanded roots, D129/D171 edge rules). `node_rows_fully_expanded` is how many structural rows a user scrolls through with everything open, before any supplier line — the number a redesign has to beat:
  | project                                              | demanded_roots | roots_with_no_bom | node_rows_fully_expanded | min_per_root | median_per_root | max_per_root | max_distinct_under_one_root | max_depth | bom_nodes_no_demanded_root_reaches | cycle_hits |
  |------------------------------------------------------|----------------|-------------------|--------------------------|--------------|-----------------|--------------|-----------------------------|-----------|------------------------------------|------------|
  | Demo — Control Unit Supply Network                   | 1              | 0                 | 13                       | 13           | 13              | 13           | 13                          | 3         | 0                                  | 0          |
  | Demo — Large Network (100 products, 1 000 suppliers) | 100            | 0                 | 4868                     | 32           | 49              | 68           | 63                          | 4         | 0                                  | 0          |
  | Demo — Large Network (100 products, 500 suppliers)   | 100            | 0                 | 4852                     | 32           | 48              | 66           | 63                          | 4         | 0                                  | 0          |
  | Project AA - ver3                                    | 1              | 0                 | 396                      | 396          | 396             | 396          | 260                         | 5         | 0                                  | 0          |
  | Project AA - version 3                               | 1              | 0                 | 396                      | 396          | 396             | 396          | 260                         | 5         | 0                                  | 0          |

**(B8) "how much M does one P need?" — the engine's flatten (Σ over paths of Π rate, NULL/0 rate → 1) against the derived deep lane (Σ `weighted` of M's edges under root P ÷ P's demand)**, for every (demanded top parent, leaf) pair. The tree shows the second; the simulation runs the first:
  | project                                              | root_leaf_pairs | agree | no_derived_row | disagree | max_abs_diff           | qty_not_1 | max_qty_per_unit |
  |------------------------------------------------------|-----------------|-------|----------------|----------|------------------------|-----------|------------------|
  | Demo — Control Unit Supply Network                   | 10              | 10    | 0              | 0        | 0.00000000000000000000 | 2         | 6.0              |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3712            | 3712  | 0              | 0        | 0.0000000000000000     | 2905      | 48.0             |
  | Demo — Large Network (100 products, 500 suppliers)   | 3674            | 3674  | 0              | 0        | 0.0000000000000000     | 2902      | 36.0             |
  | Project AA - ver3                                    | 195             | 195   | 0              | 0        | 0.0000000000000000     | 106       | 392.0            |
  | Project AA - version 3                               | 195             | 195   | 0              | 0        | 0.00000000000000000000 | 106       | 392.0            |

**(B9) derived deep lane vs the upload** — `derived_edges_not_uploaded` should be only the D129 blank-parent hangs; `derived_at` older than `bom_updated` means the tree's numbers describe an older BOM:
  | project                                              | bom_rows | no_path_root | outbound_rows | inbound_rows | uploaded_edges_not_derived | derived_edges_not_uploaded | max_bom_depth | demanded_rows_zero_volume | derived_at                    | bom_updated                   |
  |------------------------------------------------------|----------|--------------|---------------|--------------|----------------------------|----------------------------|---------------|---------------------------|-------------------------------|-------------------------------|
  | Demo — Control Unit Supply Network                   | 13       | 0            | 2             | 11           | 0                          | 0                          | 4             | 0                         | 2026-11-04 18:18:18.119822+00 | 2026-11-04 18:18:15.68349+00  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 4868     | 0            | 192           | 3054         | 0                          | 0                          | 5             | 0                         | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 500 suppliers)   | 4852     | 0            | 174           | 3067         | 0                          | 0                          | 5             | 0                         | 2026-11-12 14:07:04.808871+00 | 2026-11-12 14:07:04.808871+00 |
  | Project AA - ver3                                    | 396      | 0            | 1             | 321          | 0                          | 0                          | 5             | 0                         | 2026-09-29 10:57:50.255426+00 | 2025-09-18 23:22:43.342353+00 |
  | Project AA - version 3                               | 396      | 0            | 1             | 321          | 0                          | 0                          | 5             | 0                         | 2026-10-21 12:37:13.064236+00 | 2026-10-09 08:44:45.099603+00 |

**(B10) the one classifier (`node_list.echelon`, D127) against the upload's own shape** — any cell off the diagonal (top→product, intermediate→subassembly, leaf→material) is a node a tree would label differently from every other page:
  | project                                              | upload_shape | echelon     | ids  |
  |------------------------------------------------------|--------------|-------------|------|
  | Demo — Control Unit Supply Network                   | intermediate | subassembly | 3    |
  | Demo — Control Unit Supply Network                   | leaf         | material    | 10   |
  | Demo — Control Unit Supply Network                   | top          | product     | 1    |
  | Demo — Large Network (100 products, 1 000 suppliers) | intermediate | subassembly | 901  |
  | Demo — Large Network (100 products, 1 000 suppliers) | leaf         | material    | 1800 |
  | Demo — Large Network (100 products, 1 000 suppliers) | top          | product     | 100  |
  | Demo — Large Network (100 products, 500 suppliers)   | intermediate | subassembly | 894  |
  | Demo — Large Network (100 products, 500 suppliers)   | leaf         | material    | 1800 |
  | Demo — Large Network (100 products, 500 suppliers)   | top          | product     | 100  |
  | Project AA - ver3                                    | intermediate | subassembly | 65   |
  | Project AA - ver3                                    | leaf         | material    | 195  |
  | Project AA - ver3                                    | top          | product     | 1    |
  | Project AA - version 3                               | intermediate | subassembly | 65   |
  | Project AA - version 3                               | leaf         | material    | 195  |
  | Project AA - version 3                               | top          | product     | 1    |

**(B11) lead times and names** — what a "longest lead-time path" or a human-readable label could be built from (the BOM carries no assembly lead time for an intermediate):
  | project                                              | lanes | lead_time_null | lt_min                 | lt_max              | lead_time_units | product_master_rows | material_master_rows | materials_with_a_name |
  |------------------------------------------------------|-------|----------------|------------------------|---------------------|-----------------|---------------------|----------------------|-----------------------|
  | Demo — Control Unit Supply Network                   | 11    | 0              | 1                      | 8                   | (null)          | 1                   | 10                   | 10                    |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3054  | 0              | 1                      | 13                  | (null)          | 100                 | 1800                 | 1800                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 3067  | 0              | 1                      | 13                  | (null)          | 100                 | 1800                 | 1800                  |
  | Project AA - ver3                                    | 321   | 150            | 0                      | 55                  | (null)          | 1                   | 195                  | 0                     |
  | Project AA - version 3                               | 321   | 16             | 1.00000000000000000000 | 55.0000000000000000 | (null), week    | 1                   | 195                  | 0                     |

**(B12) the 10 largest-demand roots per project** (sample):
  | project                                              | root         | demand_wk | node_rows | distinct_nodes | depth |
  |------------------------------------------------------|--------------|-----------|-----------|----------------|-------|
  | Demo — Control Unit Supply Network                   | P-CONTROL    | 130.00    | 13        | 13             | 3     |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-003        | 160.00    | 33        | 30             | 3     |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-009        | 160.00    | 48        | 45             | 4     |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-020        | 160.00    | 44        | 43             | 4     |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-045        | 160.00    | 60        | 58             | 4     |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-048        | 160.00    | 46        | 43             | 4     |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-049        | 160.00    | 63        | 60             | 4     |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-053        | 160.00    | 47        | 45             | 4     |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-069        | 160.00    | 44        | 44             | 4     |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-078        | 160.00    | 47        | 45             | 4     |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-086        | 160.00    | 62        | 60             | 4     |
  | Demo — Large Network (100 products, 500 suppliers)   | P-044        | 161.00    | 40        | 39             | 3     |
  | Demo — Large Network (100 products, 500 suppliers)   | P-004        | 160.00    | 61        | 50             | 4     |
  | Demo — Large Network (100 products, 500 suppliers)   | P-010        | 160.00    | 62        | 54             | 4     |
  | Demo — Large Network (100 products, 500 suppliers)   | P-012        | 160.00    | 59        | 55             | 4     |
  | Demo — Large Network (100 products, 500 suppliers)   | P-043        | 160.00    | 55        | 50             | 4     |
  | Demo — Large Network (100 products, 500 suppliers)   | P-061        | 160.00    | 48        | 45             | 3     |
  | Demo — Large Network (100 products, 500 suppliers)   | P-063        | 160.00    | 54        | 50             | 4     |
  | Demo — Large Network (100 products, 500 suppliers)   | P-067        | 160.00    | 45        | 43             | 4     |
  | Demo — Large Network (100 products, 500 suppliers)   | P-077        | 160.00    | 40        | 39             | 3     |
  | Demo — Large Network (100 products, 500 suppliers)   | P-085        | 160.00    | 52        | 51             | 4     |
  | Project AA - ver3                                    | DB366 (S14A) | 1.92      | 396       | 260            | 5     |
  | Project AA - version 3                               | DB001 (V4)   | 1.92      | 396       | 260            | 5     |

**(B13) the most-shared children per project** (sample) — the "where used" cases:
  | project                                              | child             | kind | parents_n | parents                                                                                                                  | suppliers |
  |------------------------------------------------------|-------------------|------|-----------|--------------------------------------------------------------------------------------------------------------------------|-----------|
  | Demo — Large Network (100 products, 1 000 suppliers) | M-00065           | leaf | 17        | A-002-2, A-007-4, A-007-9, A-021-3, A-021-6, A-034-8, A-041-1, A-041-10, A-044-2, A-044-4, A-044-7, A-048-4, A-048-7, A- | 1         |
  | Demo — Large Network (100 products, 1 000 suppliers) | M-00215           | leaf | 15        | A-001-6, A-002-3, A-015-2, A-028-10, A-032-1, A-038-1, A-050-6, A-052-1, A-052-2, A-061-2, A-061-9, A-070-1, A-072-1, A- | 3         |
  | Demo — Large Network (100 products, 1 000 suppliers) | M-00046           | leaf | 14        | A-001-5, A-001-9, A-002-2, A-008-3, A-008-7, A-012-2, A-018-1, A-021-4, A-025-4, A-038-2, A-048-3, A-051-7, A-071-8, P-0 | 1         |
  | Demo — Large Network (100 products, 1 000 suppliers) | M-00138           | leaf | 14        | A-001-8, A-007-8, A-017-5, A-027-2, A-027-7, A-027-8, A-029-1, A-039-9, A-067-3, A-072-1, A-074-2, A-087-8, A-092-5, P-0 | 1         |
  | Demo — Large Network (100 products, 1 000 suppliers) | M-00242           | leaf | 14        | A-001-2, A-006-5, A-040-2, A-049-3, A-052-4, A-060-6, A-066-9, A-083-6, A-088-1, A-090-8, A-093-4, P-031, P-046, P-052   | 3         |
  | Demo — Large Network (100 products, 1 000 suppliers) | M-00040           | leaf | 13        | A-007-7, A-017-7, A-020-4, A-030-9, A-033-8, A-037-7, A-058-3, A-060-6, A-068-3, A-089-4, A-091-8, A-098-6, P-090        | 1         |
  | Demo — Large Network (100 products, 1 000 suppliers) | M-00229           | leaf | 12        | A-002-1, A-002-9, A-019-2, A-029-6, A-045-8, A-053-2, A-055-1, A-057-2, A-057-8, A-075-4, A-079-6, A-088-8               | 1         |
  | Demo — Large Network (100 products, 1 000 suppliers) | M-00033           | leaf | 11        | A-002-5, A-005-2, A-005-3, A-005-4, A-005-7, A-019-7, A-029-1, A-049-10, A-082-2, A-082-6, P-099                         | 3         |
  | Demo — Large Network (100 products, 1 000 suppliers) | M-00039           | leaf | 11        | A-001-8, A-008-7, A-009-3, A-011-2, A-048-5, A-059-2, A-061-6, A-078-7, A-079-7, A-087-2, A-098-5                        | 1         |
  | Demo — Large Network (100 products, 1 000 suppliers) | M-00061           | leaf | 11        | A-007-7, A-011-5, A-014-4, A-014-5, A-017-7, A-021-3, A-025-3, A-065-12, A-072-5, A-075-7, A-084-8                       | 1         |
  | Demo — Large Network (100 products, 500 suppliers)   | M-00172           | leaf | 16        | A-008-4, A-008-6, A-016-7, A-018-1, A-026-6, A-033-5, A-037-1, A-045-8, A-048-7, A-056-4, A-065-7, A-066-2, A-076-1, A-0 | 2         |
  | Demo — Large Network (100 products, 500 suppliers)   | M-00017           | leaf | 15        | A-001-5, A-004-4, A-006-7, A-009-3, A-016-12, A-016-8, A-021-8, A-026-7, A-029-4, A-031-5, A-034-9, A-045-3, A-054-4, A- | 1         |
  | Demo — Large Network (100 products, 500 suppliers)   | M-00148           | leaf | 14        | A-010-11, A-010-4, A-012-3, A-018-6, A-018-7, A-020-2, A-026-1, A-058-2, A-072-3, A-072-7, A-078-7, A-078-9, A-100-2, P- | 2         |
  | Demo — Large Network (100 products, 500 suppliers)   | M-00264           | leaf | 14        | A-004-1, A-004-6, A-005-2, A-010-4, A-024-3, A-027-6, A-037-2, A-037-6, A-040-9, A-045-2, A-045-4, A-047-7, A-054-8, A-0 | 2         |
  | Demo — Large Network (100 products, 500 suppliers)   | M-00190           | leaf | 13        | A-001-6, A-007-3, A-007-6, A-012-4, A-027-10, A-032-6, A-033-3, A-043-5, A-049-2, A-051-3, A-069-8, A-072-5, A-087-4     | 1         |
  | Demo — Large Network (100 products, 500 suppliers)   | M-00175           | leaf | 12        | A-003-3, A-003-7, A-008-6, A-008-8, A-013-10, A-018-6, A-028-1, A-033-5, A-073-6, A-083-3, A-098-9, P-079                | 1         |
  | Demo — Large Network (100 products, 500 suppliers)   | M-00038           | leaf | 11        | A-004-11, A-004-5, A-010-3, A-017-11, A-020-7, A-024-9, A-036-9, A-047-7, A-077-3, A-090-3, A-097-2                      | 1         |
  | Demo — Large Network (100 products, 500 suppliers)   | M-00092           | leaf | 11        | A-004-8, A-021-4, A-039-5, A-039-8, A-045-4, A-061-4, A-061-7, A-064-2, A-094-7, A-095-7, P-029                          | 1         |
  | Demo — Large Network (100 products, 500 suppliers)   | M-00238           | leaf | 11        | A-008-8, A-011-6, A-013-4, A-024-3, A-030-5, A-052-7, A-072-9, A-074-1, A-084-6, A-091-4, P-076                          | 2         |
  | Demo — Large Network (100 products, 500 suppliers)   | M-00299           | leaf | 11        | A-011-1, A-021-6, A-031-3, A-031-7, A-034-10, A-044-4, A-071-2, A-074-4, A-084-5, A-090-7, P-001                         | 2         |
  | Project AA - ver3                                    | ASNA2050DCJ3208   | leaf | 15        | E539.14457.000.00, E539.14459.000.00, E539.15089.000.00, E539.15112.000.00, E539.15113.000.00, E539.15274.000.00, E539.1 | 6         |
  | Project AA - ver3                                    | ASNA2050DCJ3209   | leaf | 11        | E539.14457.000.00, E539.14459.000.00, E539.15198.000.00, E539.15200.000.00, E539.15273.000.00, E539.15279.000.00, E539.1 | 6         |
  | Project AA - ver3                                    | ASNA2050DCJ3207   | leaf | 10        | E539.14457.000.00, E539.14459.000.00, E539.15405.000.00, E539.15818.000.00, E539.15819.000.00, E539.15824.000.00, E539.1 | 5         |
  | Project AA - ver3                                    | E539.14067.000.00 | leaf | 9         | E539.15277.000.00, E539.15279.000.00, E539.15280.000.00, E539.15302.000.00, E539.15405.000.00, E539.15818.000.00, E539.1 | 2         |
  | Project AA - ver3                                    | E539.14004.000.00 | leaf | 7         | E539.15198.000.00, E539.15200.000.00, E539.15273.000.00, E539.15274.000.00, E539.15276.000.00, E539.15283.000.00, E539.1 | 1         |
  | Project AA - ver3                                    | ASNA2050DXJ4008   | leaf | 6         | E532.14634.000.00, E532.16288.000.02, E539.14457.000.00, E539.14459.000.00, E539.15279.000.00, E539.15827.000.00         | 9         |
  | Project AA - ver3                                    | ASNE0254-01       | leaf | 6         | E539.15276.000.00, E539.15277.000.00, E539.15279.000.00, E539.15280.000.00, E539.15283.000.00, E539.15405.000.00         | 1         |
  | Project AA - ver3                                    | ASNA2050DXJ4010   | leaf | 5         | E539.14457.000.00, E539.15807.000.00, E539.15824.000.00, E539.15827.000.00, E539.15833.000.00                            | 9         |
  | Project AA - ver3                                    | ASNA2050DXJ4011   | leaf | 5         | E539.14457.000.00, E539.14459.000.00, E539.15818.000.00, E539.15819.000.00, E539.15827.000.00                            | 5         |
  | Project AA - ver3                                    | ASNA2051DCJ3208   | leaf | 5         | E539.14457.000.00, E539.14459.000.00, E539.15274.000.00, E539.15818.000.00, E539.15819.000.00                            | 3         |
  | Project AA - version 3                               | ASNA003           | leaf | 15        | E1.043.000.00, E1.044.000.00, E1.060.000.00, E1.061.000.00, E1.062.000.00, E1.085.000.00, E1.086.000.00, E1.087.000.00,  | 6         |
  | Project AA - version 3                               | ASNA004           | leaf | 11        | E1.043.000.00, E1.044.000.00, E1.075.000.00, E1.076.000.00, E1.084.000.00, E1.088.000.00, E1.104.000.00, E1.105.000.00,  | 6         |
  | Project AA - version 3                               | ASNA002           | leaf | 10        | E1.043.000.00, E1.044.000.00, E1.100.000.00, E1.105.000.00, E1.106.000.00, E1.107.000.00, E1.108.000.00, E1.109.000.00,  | 5         |
  | Project AA - version 3                               | E1.011.000.00     | leaf | 9         | E1.087.000.00, E1.088.000.00, E1.089.000.00, E1.091.000.00, E1.100.000.00, E1.105.000.00, E1.106.000.00, E1.107.000.00,  | 2         |
  | Project AA - version 3                               | E1.001.000.00     | leaf | 7         | E1.075.000.00, E1.076.000.00, E1.084.000.00, E1.085.000.00, E1.086.000.00, E1.090.000.00, E1.104.000.00                  | 1         |
  | Project AA - version 3                               | ASNA007           | leaf | 6         | E1.043.000.00, E1.044.000.00, E1.088.000.00, E1.109.000.00, E2.009.000.00, E2.025.000.02                                 | 9         |
  | Project AA - version 3                               | ASNE001-01        | leaf | 6         | E1.086.000.00, E1.087.000.00, E1.088.000.00, E1.089.000.00, E1.090.000.00, E1.100.000.00                                 | 1         |
  | Project AA - version 3                               | ASNA009           | leaf | 5         | E1.043.000.00, E1.104.000.00, E1.107.000.00, E1.109.000.00, E1.110.000.00                                                | 9         |
  | Project AA - version 3                               | ASNA010           | leaf | 5         | E1.043.000.00, E1.044.000.00, E1.105.000.00, E1.106.000.00, E1.109.000.00                                                | 5         |
  | Project AA - version 3                               | ASNA018           | leaf | 5         | E1.043.000.00, E1.044.000.00, E1.085.000.00, E1.105.000.00, E1.106.000.00                                                | 3         |

**(B14) the widest parents per project** (sample):
  | project                                              | parent            | kind         | children | child_level |
  |------------------------------------------------------|-------------------|--------------|----------|-------------|
  | Demo — Control Unit Supply Network                   | P-CONTROL         | top          | 4        | 1           |
  | Demo — Control Unit Supply Network                   | A-BOARD           | intermediate | 3        | 3           |
  | Demo — Control Unit Supply Network                   | A-ELEC            | intermediate | 3        | 2           |
  | Demo — Control Unit Supply Network                   | A-HOUSING         | intermediate | 3        | 2           |
  | Demo — Large Network (100 products, 1 000 suppliers) | A-002-1           | intermediate | 7        | 2           |
  | Demo — Large Network (100 products, 1 000 suppliers) | A-004-1           | intermediate | 7        | 2           |
  | Demo — Large Network (100 products, 1 000 suppliers) | A-006-1           | intermediate | 7        | 2           |
  | Demo — Large Network (100 products, 1 000 suppliers) | A-007-1           | intermediate | 7        | 2           |
  | Demo — Large Network (100 products, 1 000 suppliers) | A-007-8           | intermediate | 7        | 2           |
  | Demo — Large Network (100 products, 1 000 suppliers) | A-008-2           | intermediate | 7        | 3           |
  | Demo — Large Network (100 products, 1 000 suppliers) | A-010-7           | intermediate | 7        | 3           |
  | Demo — Large Network (100 products, 1 000 suppliers) | A-011-7           | intermediate | 7        | 2           |
  | Demo — Large Network (100 products, 500 suppliers)   | A-003-1           | intermediate | 7        | 2           |
  | Demo — Large Network (100 products, 500 suppliers)   | A-003-4           | intermediate | 7        | 3           |
  | Demo — Large Network (100 products, 500 suppliers)   | A-003-9           | intermediate | 7        | 2           |
  | Demo — Large Network (100 products, 500 suppliers)   | A-004-1           | intermediate | 7        | 2           |
  | Demo — Large Network (100 products, 500 suppliers)   | A-004-8           | intermediate | 7        | 2           |
  | Demo — Large Network (100 products, 500 suppliers)   | A-005-2           | intermediate | 7        | 3           |
  | Demo — Large Network (100 products, 500 suppliers)   | A-008-2           | intermediate | 7        | 3           |
  | Demo — Large Network (100 products, 500 suppliers)   | A-008-7           | intermediate | 7        | 2           |
  | Project AA - ver3                                    | E532.14634.000.00 | intermediate | 36       | 4           |
  | Project AA - ver3                                    | E539.14457.000.00 | intermediate | 24       | 4           |
  | Project AA - ver3                                    | E539.14459.000.00 | intermediate | 19       | 4           |
  | Project AA - ver3                                    | E539.15818.000.00 | intermediate | 19       | 4           |
  | Project AA - ver3                                    | E539.15405.000.00 | intermediate | 16       | 4           |
  | Project AA - ver3                                    | E539.15827.000.00 | intermediate | 16       | 4           |
  | Project AA - ver3                                    | E539.15280.000.00 | intermediate | 15       | 4           |
  | Project AA - ver3                                    | E539.15819.000.00 | intermediate | 15       | 4           |
  | Project AA - version 3                               | E2.009.000.00     | intermediate | 36       | 4           |
  | Project AA - version 3                               | E1.043.000.00     | intermediate | 24       | 4           |
  | Project AA - version 3                               | E1.044.000.00     | intermediate | 19       | 4           |
  | Project AA - version 3                               | E1.105.000.00     | intermediate | 19       | 4           |
  | Project AA - version 3                               | E1.100.000.00     | intermediate | 16       | 4           |
  | Project AA - version 3                               | E1.109.000.00     | intermediate | 16       | 4           |
  | Project AA - version 3                               | E1.089.000.00     | intermediate | 15       | 4           |
  | Project AA - version 3                               | E1.106.000.00     | intermediate | 15       | 4           |

**(B15) lines that need a user's attention, per class** (first 8 ids each):
  (no rows)

**(B16) the first 45 path-ordered rows under each project's largest-demand root** — the real subtree a mockup is drawn from:
  | project                                              | depth | node                 | rate | suppliers | path                                                                                       |
  |------------------------------------------------------|-------|----------------------|------|-----------|--------------------------------------------------------------------------------------------|
  | Demo — Control Unit Supply Network                   | 0     | P-CONTROL            |      | 0         | P-CONTROL                                                                                  |
  | Demo — Control Unit Supply Network                   | 1     | A-ELEC               | 1    | 0         | P-CONTROL > A-ELEC                                                                         |
  | Demo — Control Unit Supply Network                   | 2     | A-BOARD              | 1    | 0         | P-CONTROL > A-ELEC > A-BOARD                                                               |
  | Demo — Control Unit Supply Network                   | 3     | M-CAP                | 1    | 1         | P-CONTROL > A-ELEC > A-BOARD > M-CAP                                                       |
  | Demo — Control Unit Supply Network                   | 3     | M-MCU                | 1    | 2         | P-CONTROL > A-ELEC > A-BOARD > M-MCU                                                       |
  | Demo — Control Unit Supply Network                   | 3     | M-PCB                | 1    | 1         | P-CONTROL > A-ELEC > A-BOARD > M-PCB                                                       |
  | Demo — Control Unit Supply Network                   | 2     | M-CONNECTOR          | 2    | 1         | P-CONTROL > A-ELEC > M-CONNECTOR                                                           |
  | Demo — Control Unit Supply Network                   | 2     | M-SENSOR             | 1    | 1         | P-CONTROL > A-ELEC > M-SENSOR                                                              |
  | Demo — Control Unit Supply Network                   | 1     | A-HOUSING            | 1    | 0         | P-CONTROL > A-HOUSING                                                                      |
  | Demo — Control Unit Supply Network                   | 2     | M-SCREW              | 6    | 1         | P-CONTROL > A-HOUSING > M-SCREW                                                            |
  | Demo — Control Unit Supply Network                   | 2     | M-SEAL               | 1    | 1         | P-CONTROL > A-HOUSING > M-SEAL                                                             |
  | Demo — Control Unit Supply Network                   | 2     | M-SHELL              | 1    | 1         | P-CONTROL > A-HOUSING > M-SHELL                                                            |
  | Demo — Control Unit Supply Network                   | 1     | M-HARNESS            | 1    | 1         | P-CONTROL > M-HARNESS                                                                      |
  | Demo — Control Unit Supply Network                   | 1     | M-LABEL              | 1    | 1         | P-CONTROL > M-LABEL                                                                        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 0     | P-003                |      | 0         | P-003                                                                                      |
  | Demo — Large Network (100 products, 1 000 suppliers) | 1     | A-003-1              | 1    | 0         | P-003 > A-003-1                                                                            |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | A-003-2              | 1    | 0         | P-003 > A-003-1 > A-003-2                                                                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3     | M-00172              | 2    | 1         | P-003 > A-003-1 > A-003-2 > M-00172                                                        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3     | M-00218              | 1    | 1         | P-003 > A-003-1 > A-003-2 > M-00218                                                        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3     | M-00248              | 4    | 2         | P-003 > A-003-1 > A-003-2 > M-00248                                                        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3     | M-01231              | 1    | 2         | P-003 > A-003-1 > A-003-2 > M-01231                                                        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | M-00106              | 4    | 1         | P-003 > A-003-1 > M-00106                                                                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | M-00167              | 1    | 2         | P-003 > A-003-1 > M-00167                                                                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | M-00579              | 6    | 2         | P-003 > A-003-1 > M-00579                                                                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | M-01475              | 2    | 2         | P-003 > A-003-1 > M-01475                                                                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 1     | A-003-3              | 1    | 0         | P-003 > A-003-3                                                                            |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | A-003-4              | 2    | 0         | P-003 > A-003-3 > A-003-4                                                                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3     | M-00029              | 1    | 3         | P-003 > A-003-3 > A-003-4 > M-00029                                                        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3     | M-00281              | 4    | 1         | P-003 > A-003-3 > A-003-4 > M-00281                                                        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3     | M-00597              | 6    | 1         | P-003 > A-003-3 > A-003-4 > M-00597                                                        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3     | M-00940              | 2    | 1         | P-003 > A-003-3 > A-003-4 > M-00940                                                        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3     | M-01432              | 1    | 1         | P-003 > A-003-3 > A-003-4 > M-01432                                                        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | M-00024              | 6    | 1         | P-003 > A-003-3 > M-00024                                                                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | M-00947              | 6    | 1         | P-003 > A-003-3 > M-00947                                                                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | M-01432              | 1    | 1         | P-003 > A-003-3 > M-01432                                                                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 1     | A-003-5              | 2    | 0         | P-003 > A-003-5                                                                            |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | A-003-6              | 1    | 0         | P-003 > A-003-5 > A-003-6                                                                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3     | M-00233              | 4    | 2         | P-003 > A-003-5 > A-003-6 > M-00233                                                        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3     | M-00401              | 1    | 3         | P-003 > A-003-5 > A-003-6 > M-00401                                                        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3     | M-00433              | 1    | 2         | P-003 > A-003-5 > A-003-6 > M-00433                                                        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3     | M-00911              | 1    | 2         | P-003 > A-003-5 > A-003-6 > M-00911                                                        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | M-00042              | 2    | 1         | P-003 > A-003-5 > M-00042                                                                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | M-00103              | 4    | 1         | P-003 > A-003-5 > M-00103                                                                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | M-00181              | 6    | 2         | P-003 > A-003-5 > M-00181                                                                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | M-00346              | 1    | 1         | P-003 > A-003-5 > M-00346                                                                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 2     | M-01475              | 1    | 2         | P-003 > A-003-5 > M-01475                                                                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 1     | M-00167              | 2    | 2         | P-003 > M-00167                                                                            |
  | Demo — Large Network (100 products, 1 000 suppliers) | 1     | M-00297              | 4    | 2         | P-003 > M-00297                                                                            |
  | Demo — Large Network (100 products, 500 suppliers)   | 0     | P-044                |      | 0         | P-044                                                                                      |
  | Demo — Large Network (100 products, 500 suppliers)   | 1     | A-044-1              | 1    | 0         | P-044 > A-044-1                                                                            |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | A-044-2              | 1    | 0         | P-044 > A-044-1 > A-044-2                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-00695              | 1    | 2         | P-044 > A-044-1 > A-044-2 > M-00695                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-00766              | 4    | 3         | P-044 > A-044-1 > A-044-2 > M-00766                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-01355              | 6    | 1         | P-044 > A-044-1 > A-044-2 > M-01355                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | M-00005              | 1    | 3         | P-044 > A-044-1 > M-00005                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | M-00103              | 1    | 3         | P-044 > A-044-1 > M-00103                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | M-00139              | 1    | 1         | P-044 > A-044-1 > M-00139                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | M-01605              | 4    | 2         | P-044 > A-044-1 > M-01605                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 1     | A-044-3              | 1    | 0         | P-044 > A-044-3                                                                            |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | A-044-4              | 1    | 0         | P-044 > A-044-3 > A-044-4                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-00210              | 2    | 1         | P-044 > A-044-3 > A-044-4 > M-00210                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-00259              | 4    | 2         | P-044 > A-044-3 > A-044-4 > M-00259                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-00299              | 1    | 2         | P-044 > A-044-3 > A-044-4 > M-00299                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-00475              | 4    | 2         | P-044 > A-044-3 > A-044-4 > M-00475                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-01542              | 4    | 3         | P-044 > A-044-3 > A-044-4 > M-01542                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | A-044-5              | 1    | 0         | P-044 > A-044-3 > A-044-5                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-00391              | 1    | 1         | P-044 > A-044-3 > A-044-5 > M-00391                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-00434              | 2    | 2         | P-044 > A-044-3 > A-044-5 > M-00434                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-00617              | 2    | 1         | P-044 > A-044-3 > A-044-5 > M-00617                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-01237              | 1    | 2         | P-044 > A-044-3 > A-044-5 > M-01237                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-01324              | 2    | 2         | P-044 > A-044-3 > A-044-5 > M-01324                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | M-00099              | 1    | 2         | P-044 > A-044-3 > M-00099                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | M-00445              | 6    | 1         | P-044 > A-044-3 > M-00445                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | M-00478              | 1    | 2         | P-044 > A-044-3 > M-00478                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | M-01095              | 1    | 2         | P-044 > A-044-3 > M-01095                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | M-01234              | 1    | 1         | P-044 > A-044-3 > M-01234                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 1     | A-044-6              | 1    | 0         | P-044 > A-044-6                                                                            |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | A-044-7              | 2    | 0         | P-044 > A-044-6 > A-044-7                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-00098              | 2    | 3         | P-044 > A-044-6 > A-044-7 > M-00098                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-00228              | 2    | 1         | P-044 > A-044-6 > A-044-7 > M-00228                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-00655              | 2    | 1         | P-044 > A-044-6 > A-044-7 > M-00655                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-01355              | 2    | 1         | P-044 > A-044-6 > A-044-7 > M-01355                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-01429              | 4    | 2         | P-044 > A-044-6 > A-044-7 > M-01429                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 3     | M-01585              | 2    | 1         | P-044 > A-044-6 > A-044-7 > M-01585                                                        |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | M-00861              | 6    | 2         | P-044 > A-044-6 > M-00861                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | M-01154              | 2    | 3         | P-044 > A-044-6 > M-01154                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 2     | M-01616              | 2    | 1         | P-044 > A-044-6 > M-01616                                                                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 1     | M-00489              | 1    | 1         | P-044 > M-00489                                                                            |
  | Demo — Large Network (100 products, 500 suppliers)   | 1     | M-01584              | 6    | 1         | P-044 > M-01584                                                                            |
  | Project AA - ver3                                    | 0     | DB366 (S14A)         |      | 0         | DB366 (S14A)                                                                               |
  | Project AA - ver3                                    | 1     | WP1                  | 1    | 0         | DB366 (S14A) > WP1                                                                         |
  | Project AA - ver3                                    | 2     | DSC71N               | 1    | 0         | DB366 (S14A) > WP1 > DSC71N                                                                |
  | Project AA - ver3                                    | 3     | E539.15112.000.11-SA | 1    | 0         | DB366 (S14A) > WP1 > DSC71N > E539.15112.000.11-SA                                         |
  | Project AA - ver3                                    | 4     | E532.16266.000.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15112.000.11-SA > E532.16266.000.00                     |
  | Project AA - ver3                                    | 4     | E539.15112.000.00    | 1    | 0         | DB366 (S14A) > WP1 > DSC71N > E539.15112.000.11-SA > E539.15112.000.00                     |
  | Project AA - ver3                                    | 5     | ASNA2050DCJ3208      | 8    | 6         | DB366 (S14A) > WP1 > DSC71N > E539.15112.000.11-SA > E539.15112.000.00 > ASNA2050DCJ3208   |
  | Project AA - ver3                                    | 5     | E539.14519.000.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15112.000.11-SA > E539.15112.000.00 > E539.14519.000.00 |
  | Project AA - ver3                                    | 3     | E539.15113.000.11-SA | 1    | 0         | DB366 (S14A) > WP1 > DSC71N > E539.15113.000.11-SA                                         |
  | Project AA - ver3                                    | 4     | E532.16267.000.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15113.000.11-SA > E532.16267.000.00                     |
  | Project AA - ver3                                    | 4     | E539.15113.000.00    | 1    | 0         | DB366 (S14A) > WP1 > DSC71N > E539.15113.000.11-SA > E539.15113.000.00                     |
  | Project AA - ver3                                    | 5     | ASNA2050DCJ3208      | 8    | 6         | DB366 (S14A) > WP1 > DSC71N > E539.15113.000.11-SA > E539.15113.000.00 > ASNA2050DCJ3208   |
  | Project AA - ver3                                    | 5     | E539.14055.200.00    | 2    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15113.000.11-SA > E539.15113.000.00 > E539.14055.200.00 |
  | Project AA - ver3                                    | 5     | E539.14519.000.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15113.000.11-SA > E539.15113.000.00 > E539.14519.000.00 |
  | Project AA - ver3                                    | 3     | E539.15198.000.14-SA | 1    | 0         | DB366 (S14A) > WP1 > DSC71N > E539.15198.000.14-SA                                         |
  | Project AA - ver3                                    | 4     | E532.15529.200.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15198.000.14-SA > E532.15529.200.00                     |
  | Project AA - ver3                                    | 4     | E532.15529.201.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15198.000.14-SA > E532.15529.201.00                     |
  | Project AA - ver3                                    | 4     | E532.16272.202.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15198.000.14-SA > E532.16272.202.00                     |
  | Project AA - ver3                                    | 4     | E539.15198.000.00    | 1    | 0         | DB366 (S14A) > WP1 > DSC71N > E539.15198.000.14-SA > E539.15198.000.00                     |
  | Project AA - ver3                                    | 5     | ASNA2050DCJ3209      | 12   | 6         | DB366 (S14A) > WP1 > DSC71N > E539.15198.000.14-SA > E539.15198.000.00 > ASNA2050DCJ3209   |
  | Project AA - ver3                                    | 5     | ASNA2051DCJ3209      | 4    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15198.000.14-SA > E539.15198.000.00 > ASNA2051DCJ3209   |
  | Project AA - ver3                                    | 5     | E539.14004.000.00    | 2    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15198.000.14-SA > E539.15198.000.00 > E539.14004.000.00 |
  | Project AA - ver3                                    | 5     | E539.14006.000.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15198.000.14-SA > E539.15198.000.00 > E539.14006.000.00 |
  | Project AA - ver3                                    | 5     | E539.14006.001.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15198.000.14-SA > E539.15198.000.00 > E539.14006.001.00 |
  | Project AA - ver3                                    | 5     | E539.15195.200.00    | 2    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15198.000.14-SA > E539.15198.000.00 > E539.15195.200.00 |
  | Project AA - ver3                                    | 3     | E539.15200.000.12-SA | 1    | 0         | DB366 (S14A) > WP1 > DSC71N > E539.15200.000.12-SA                                         |
  | Project AA - ver3                                    | 4     | E532.16272.200.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15200.000.12-SA > E532.16272.200.00                     |
  | Project AA - ver3                                    | 4     | E539.15200.000.00    | 1    | 0         | DB366 (S14A) > WP1 > DSC71N > E539.15200.000.12-SA > E539.15200.000.00                     |
  | Project AA - ver3                                    | 5     | ASNA2050DCJ3209      | 25   | 6         | DB366 (S14A) > WP1 > DSC71N > E539.15200.000.12-SA > E539.15200.000.00 > ASNA2050DCJ3209   |
  | Project AA - ver3                                    | 5     | ASNA2051DCJ3209      | 25   | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15200.000.12-SA > E539.15200.000.00 > ASNA2051DCJ3209   |
  | Project AA - ver3                                    | 5     | E539.14004.000.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15200.000.12-SA > E539.15200.000.00 > E539.14004.000.00 |
  | Project AA - ver3                                    | 5     | E539.14006.000.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15200.000.12-SA > E539.15200.000.00 > E539.14006.000.00 |
  | Project AA - ver3                                    | 5     | E539.14006.001.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15200.000.12-SA > E539.15200.000.00 > E539.14006.001.00 |
  | Project AA - ver3                                    | 5     | E539.14021.000.00    | 2    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15200.000.12-SA > E539.15200.000.00 > E539.14021.000.00 |
  | Project AA - ver3                                    | 5     | E539.15195.200.00    | 2    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15200.000.12-SA > E539.15200.000.00 > E539.15195.200.00 |
  | Project AA - ver3                                    | 3     | E539.15273.000.11-SA | 1    | 0         | DB366 (S14A) > WP1 > DSC71N > E539.15273.000.11-SA                                         |
  | Project AA - ver3                                    | 4     | E532.16263.200.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15273.000.11-SA > E532.16263.200.00                     |
  | Project AA - ver3                                    | 4     | E539.15273.000.00    | 1    | 0         | DB366 (S14A) > WP1 > DSC71N > E539.15273.000.11-SA > E539.15273.000.00                     |
  | Project AA - ver3                                    | 5     | ASNA2050DCJ3209      | 16   | 6         | DB366 (S14A) > WP1 > DSC71N > E539.15273.000.11-SA > E539.15273.000.00 > ASNA2050DCJ3209   |
  | Project AA - ver3                                    | 5     | E539.14004.000.00    | 4    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15273.000.11-SA > E539.15273.000.00 > E539.14004.000.00 |
  | Project AA - ver3                                    | 5     | E539.14005.000.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15273.000.11-SA > E539.15273.000.00 > E539.14005.000.00 |
  | Project AA - ver3                                    | 5     | E539.14006.000.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15273.000.11-SA > E539.15273.000.00 > E539.14006.000.00 |
  | Project AA - ver3                                    | 5     | E539.14007.000.00    | 2    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15273.000.11-SA > E539.15273.000.00 > E539.14007.000.00 |
  | Project AA - ver3                                    | 5     | E539.15195.200.00    | 1    | 1         | DB366 (S14A) > WP1 > DSC71N > E539.15273.000.11-SA > E539.15273.000.00 > E539.15195.200.00 |
  | Project AA - ver3                                    | 3     | E539.15274.000.11-SA | 1    | 0         | DB366 (S14A) > WP1 > DSC71N > E539.15274.000.11-SA                                         |
  | Project AA - version 3                               | 0     | DB001 (V4)           |      | 0         | DB001 (V4)                                                                                 |
  | Project AA - version 3                               | 1     | WP001                | 1    | 0         | DB001 (V4) > WP001                                                                         |
  | Project AA - version 3                               | 2     | DSC001               | 1    | 0         | DB001 (V4) > WP001 > DSC001                                                                |
  | Project AA - version 3                               | 3     | E1.061.000.11-SA     | 1    | 0         | DB001 (V4) > WP001 > DSC001 > E1.061.000.11-SA                                             |
  | Project AA - version 3                               | 4     | E1.061.000.00        | 1    | 0         | DB001 (V4) > WP001 > DSC001 > E1.061.000.11-SA > E1.061.000.00                             |
  | Project AA - version 3                               | 5     | ASNA003              | 8    | 6         | DB001 (V4) > WP001 > DSC001 > E1.061.000.11-SA > E1.061.000.00 > ASNA003                   |
  | Project AA - version 3                               | 5     | E1.047.000.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.061.000.11-SA > E1.061.000.00 > E1.047.000.00             |
  | Project AA - version 3                               | 4     | E2.020.000.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.061.000.11-SA > E2.020.000.00                             |
  | Project AA - version 3                               | 3     | E1.062.000.11-SA     | 1    | 0         | DB001 (V4) > WP001 > DSC001 > E1.062.000.11-SA                                             |
  | Project AA - version 3                               | 4     | E1.062.000.00        | 1    | 0         | DB001 (V4) > WP001 > DSC001 > E1.062.000.11-SA > E1.062.000.00                             |
  | Project AA - version 3                               | 5     | ASNA003              | 8    | 6         | DB001 (V4) > WP001 > DSC001 > E1.062.000.11-SA > E1.062.000.00 > ASNA003                   |
  | Project AA - version 3                               | 5     | E1.007.200.00        | 2    | 1         | DB001 (V4) > WP001 > DSC001 > E1.062.000.11-SA > E1.062.000.00 > E1.007.200.00             |
  | Project AA - version 3                               | 5     | E1.047.000.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.062.000.11-SA > E1.062.000.00 > E1.047.000.00             |
  | Project AA - version 3                               | 4     | E2.021.000.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.062.000.11-SA > E2.021.000.00                             |
  | Project AA - version 3                               | 3     | E1.075.000.14-SA     | 1    | 0         | DB001 (V4) > WP001 > DSC001 > E1.075.000.14-SA                                             |
  | Project AA - version 3                               | 4     | E1.075.000.00        | 1    | 0         | DB001 (V4) > WP001 > DSC001 > E1.075.000.14-SA > E1.075.000.00                             |
  | Project AA - version 3                               | 5     | ASNA004              | 12   | 6         | DB001 (V4) > WP001 > DSC001 > E1.075.000.14-SA > E1.075.000.00 > ASNA004                   |
  | Project AA - version 3                               | 5     | ASNA019              | 4    | 1         | DB001 (V4) > WP001 > DSC001 > E1.075.000.14-SA > E1.075.000.00 > ASNA019                   |
  | Project AA - version 3                               | 5     | E1.001.000.00        | 2    | 1         | DB001 (V4) > WP001 > DSC001 > E1.075.000.14-SA > E1.075.000.00 > E1.001.000.00             |
  | Project AA - version 3                               | 5     | E1.003.000.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.075.000.14-SA > E1.075.000.00 > E1.003.000.00             |
  | Project AA - version 3                               | 5     | E1.003.001.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.075.000.14-SA > E1.075.000.00 > E1.003.001.00             |
  | Project AA - version 3                               | 5     | E1.073.200.00        | 2    | 1         | DB001 (V4) > WP001 > DSC001 > E1.075.000.14-SA > E1.075.000.00 > E1.073.200.00             |
  | Project AA - version 3                               | 4     | E2.014.200.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.075.000.14-SA > E2.014.200.00                             |
  | Project AA - version 3                               | 4     | E2.014.201.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.075.000.14-SA > E2.014.201.00                             |
  | Project AA - version 3                               | 4     | E2.024.202.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.075.000.14-SA > E2.024.202.00                             |
  | Project AA - version 3                               | 3     | E1.076.000.12-SA     | 1    | 0         | DB001 (V4) > WP001 > DSC001 > E1.076.000.12-SA                                             |
  | Project AA - version 3                               | 4     | E1.076.000.00        | 1    | 0         | DB001 (V4) > WP001 > DSC001 > E1.076.000.12-SA > E1.076.000.00                             |
  | Project AA - version 3                               | 5     | ASNA004              | 25   | 6         | DB001 (V4) > WP001 > DSC001 > E1.076.000.12-SA > E1.076.000.00 > ASNA004                   |
  | Project AA - version 3                               | 5     | ASNA019              | 25   | 1         | DB001 (V4) > WP001 > DSC001 > E1.076.000.12-SA > E1.076.000.00 > ASNA019                   |
  | Project AA - version 3                               | 5     | E1.001.000.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.076.000.12-SA > E1.076.000.00 > E1.001.000.00             |
  | Project AA - version 3                               | 5     | E1.003.000.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.076.000.12-SA > E1.076.000.00 > E1.003.000.00             |
  | Project AA - version 3                               | 5     | E1.003.001.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.076.000.12-SA > E1.076.000.00 > E1.003.001.00             |
  | Project AA - version 3                               | 5     | E1.006.000.00        | 2    | 1         | DB001 (V4) > WP001 > DSC001 > E1.076.000.12-SA > E1.076.000.00 > E1.006.000.00             |
  | Project AA - version 3                               | 5     | E1.073.200.00        | 2    | 1         | DB001 (V4) > WP001 > DSC001 > E1.076.000.12-SA > E1.076.000.00 > E1.073.200.00             |
  | Project AA - version 3                               | 4     | E2.024.200.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.076.000.12-SA > E2.024.200.00                             |
  | Project AA - version 3                               | 3     | E1.084.000.11-SA     | 1    | 0         | DB001 (V4) > WP001 > DSC001 > E1.084.000.11-SA                                             |
  | Project AA - version 3                               | 4     | E1.084.000.00        | 1    | 0         | DB001 (V4) > WP001 > DSC001 > E1.084.000.11-SA > E1.084.000.00                             |
  | Project AA - version 3                               | 5     | ASNA004              | 16   | 6         | DB001 (V4) > WP001 > DSC001 > E1.084.000.11-SA > E1.084.000.00 > ASNA004                   |
  | Project AA - version 3                               | 5     | E1.001.000.00        | 4    | 1         | DB001 (V4) > WP001 > DSC001 > E1.084.000.11-SA > E1.084.000.00 > E1.001.000.00             |
  | Project AA - version 3                               | 5     | E1.002.000.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.084.000.11-SA > E1.084.000.00 > E1.002.000.00             |
  | Project AA - version 3                               | 5     | E1.003.000.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.084.000.11-SA > E1.084.000.00 > E1.003.000.00             |
  | Project AA - version 3                               | 5     | E1.004.000.00        | 2    | 1         | DB001 (V4) > WP001 > DSC001 > E1.084.000.11-SA > E1.084.000.00 > E1.004.000.00             |
  | Project AA - version 3                               | 5     | E1.073.200.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.084.000.11-SA > E1.084.000.00 > E1.073.200.00             |
  | Project AA - version 3                               | 4     | E2.018.200.00        | 1    | 1         | DB001 (V4) > WP001 > DSC001 > E1.084.000.11-SA > E2.018.200.00                             |
  | Project AA - version 3                               | 3     | E1.085.000.11-SA     | 1    | 0         | DB001 (V4) > WP001 > DSC001 > E1.085.000.11-SA                                             |

### §15 · BOM usability Phase 1 — what the Supplier tree's cells read from the derived lane
<!-- at 2026-12-23T17:22:01.292Z -->


**(B17) derived-lane rows per `data_source` × `path_root`** — the tree reads a bom row's numbers only when its `path_root` equals an outbound row's `from_location`:
  | project                                              | data_source | path_root   | rows | bom_depth_null | level_values | sum_weighted | weighted_zero_or_null | first_created                 | last_created                  |
  |------------------------------------------------------|-------------|-------------|------|----------------|--------------|--------------|-----------------------|-------------------------------|-------------------------------|
  | Demo — Control Unit Supply Network                   | bom         | P-CONTROL   | 13   | 0              | 1,2,3        | 2470.0000    | 0                     | 2026-11-04 18:18:18.119822+00 | 2026-11-04 18:18:18.119822+00 |
  | Demo — Control Unit Supply Network                   | inbound     | M-MCU       | 2    | 0              | 4            | 130.0000     | 0                     | 2026-11-04 18:18:18.119822+00 | 2026-11-04 18:18:18.119822+00 |
  | Demo — Control Unit Supply Network                   | inbound     | M-CONNECTOR | 1    | 0              | 3            | 260.0000     | 0                     | 2026-11-04 18:18:18.119822+00 | 2026-11-04 18:18:18.119822+00 |
  | Demo — Control Unit Supply Network                   | inbound     | M-HARNESS   | 1    | 0              | 2            | 130.0000     | 0                     | 2026-11-04 18:18:18.119822+00 | 2026-11-04 18:18:18.119822+00 |
  | Demo — Control Unit Supply Network                   | inbound     | M-LABEL     | 1    | 0              | 2            | 130.0000     | 0                     | 2026-11-04 18:18:18.119822+00 | 2026-11-04 18:18:18.119822+00 |
  | Demo — Control Unit Supply Network                   | inbound     | M-SCREW     | 1    | 0              | 3            | 780.0000     | 0                     | 2026-11-04 18:18:18.119822+00 | 2026-11-04 18:18:18.119822+00 |
  | Demo — Control Unit Supply Network                   | inbound     | M-SEAL      | 1    | 0              | 3            | 130.0000     | 0                     | 2026-11-04 18:18:18.119822+00 | 2026-11-04 18:18:18.119822+00 |
  | Demo — Control Unit Supply Network                   | inbound     | M-SENSOR    | 1    | 0              | 3            | 130.0000     | 0                     | 2026-11-04 18:18:18.119822+00 | 2026-11-04 18:18:18.119822+00 |
  | Demo — Control Unit Supply Network                   | inbound     | M-SHELL     | 1    | 0              | 3            | 130.0000     | 0                     | 2026-11-04 18:18:18.119822+00 | 2026-11-04 18:18:18.119822+00 |
  | Demo — Control Unit Supply Network                   | inbound     | M-PCB       | 1    | 0              | 4            | 130.0000     | 0                     | 2026-11-04 18:18:18.119822+00 | 2026-11-04 18:18:18.119822+00 |
  | Demo — Control Unit Supply Network                   | inbound     | M-CAP       | 1    | 0              | 4            | 130.0000     | 0                     | 2026-11-04 18:18:18.119822+00 | 2026-11-04 18:18:18.119822+00 |
  | Demo — Control Unit Supply Network                   | outbound    | P-CONTROL   | 2    | 0              | 0            | 130.0000     | 0                     | 2026-11-04 18:18:18.119822+00 | 2026-11-04 18:18:18.119822+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-060       | 68   | 0              | 1,2,3,4      | 10200.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-071       | 64   | 0              | 1,2,3,4      | 12720.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-049       | 63   | 0              | 1,2,3,4      | 54880.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-098       | 63   | 0              | 1,2,3,4      | 6360.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-086       | 62   | 0              | 1,2,3,4      | 29760.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-045       | 60   | 0              | 1,2,3,4      | 44480.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-044       | 60   | 0              | 1,2,3,4      | 47859.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-066       | 59   | 0              | 1,2,3,4      | 6000.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-083       | 58   | 0              | 1,2,3,4      | 4240.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-096       | 58   | 0              | 1,2,3,4      | 23760.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-007       | 57   | 0              | 1,2,3,4      | 6940.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-041       | 57   | 0              | 1,2,3,4      | 16800.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-093       | 57   | 0              | 1,2,3,4      | 44640.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-039       | 57   | 0              | 1,2,3,4      | 5760.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-017       | 56   | 0              | 1,2,3,4      | 6870.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-065       | 56   | 0              | 1,2,3,4      | 34000.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-063       | 56   | 0              | 1,2,3,4      | 36360.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-064       | 56   | 0              | 1,2,3,4      | 8400.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-076       | 56   | 0              | 1,2,3,4      | 7260.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-028       | 55   | 0              | 1,2,3,4      | 11880.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-047       | 55   | 0              | 1,2,3,4      | 10640.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-023       | 54   | 0              | 1,2,3,4      | 21200.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-058       | 54   | 0              | 1,2,3,4      | 9120.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-019       | 54   | 0              | 1,2,3,4      | 23640.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-085       | 54   | 0              | 1,2,3,4      | 18720.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-091       | 54   | 0              | 1,2,3,4      | 29640.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-027       | 53   | 0              | 1,2,3,4      | 6840.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-018       | 53   | 0              | 1,2,3,4      | 4940.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-084       | 52   | 0              | 1,2,3,4      | 24400.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-054       | 52   | 0              | 1,2,3,4      | 32880.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-074       | 52   | 0              | 1,2,3,4      | 25168.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-087       | 51   | 0              | 1,2,3,4      | 2880.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-004       | 51   | 0              | 1,2,3,4      | 3660.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-031       | 51   | 0              | 1,2,3,4      | 15120.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-059       | 51   | 0              | 1,2,3,4      | 22300.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-015       | 51   | 0              | 1,2,3,4      | 5160.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-032       | 51   | 0              | 1,2,3,4      | 21600.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-040       | 51   | 0              | 1,2,3        | 31680.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-090       | 51   | 0              | 1,2,3,4      | 30080.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-043       | 51   | 0              | 1,2,3        | 4580.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-088       | 50   | 0              | 1,2,3,4      | 1980.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-095       | 50   | 0              | 1,2,3,4      | 5200.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-056       | 50   | 0              | 1,2,3,4      | 20705.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-062       | 50   | 0              | 1,2,3,4      | 7080.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-006       | 50   | 0              | 1,2,3,4      | 7640.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-002       | 50   | 0              | 1,2,3        | 11346.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-061       | 50   | 0              | 1,2,3,4      | 3810.0000    | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom         | P-012       | 49   | 0              | 1,2,3,4      | 13400.0000   | 0                     | 2026-11-06 12:50:47.081819+00 | 2026-11-06 12:50:47.081819+00 |

**(B18) the derived lane's outbound rows** — the tree's roots and their demand:
  | project                                              | from_location | to_location | path_root | weighted             | level | bom_depth |
  |------------------------------------------------------|---------------|-------------|-----------|----------------------|-------|-----------|
  | Demo — Control Unit Supply Network                   | P-CONTROL     | C-SERVICE   | P-CONTROL | 30.0000000000000000  | 0     | 0         |
  | Demo — Control Unit Supply Network                   | P-CONTROL     | C-ASSEMBLY  | P-CONTROL | 100.0000000000000000 | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-038         | C-08        | P-038     | 100.0000000000000000 | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-034         | C-20        | P-034     | 9.0000000000000000   | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-035         | C-13        | P-035     | 19.0000000000000000  | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-037         | C-24        | P-037     | 20.0000000000000000  | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-031         | C-22        | P-031     | 19.0000000000000000  | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-030         | C-13        | P-030     | 45.0000000000000000  | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-033         | C-04        | P-033     | 57.0000000000000000  | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-034         | C-14        | P-034     | 10.0000000000000000  | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-035         | C-11        | P-035     | 33.0000000000000000  | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-035         | C-16        | P-035     | 29.0000000000000000  | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-036         | C-08        | P-036     | 45.0000000000000000  | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-036         | C-25        | P-036     | 55.0000000000000000  | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-032         | C-20        | P-032     | 80.0000000000000000  | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-034         | C-25        | P-034     | 11.0000000000000000  | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-030         | C-12        | P-030     | 15.0000000000000000  | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-031         | C-03        | P-031     | 61.0000000000000000  | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-033         | C-12        | P-033     | 63.0000000000000000  | 0     | 0         |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-039         | C-12        | P-039     | 10.0000000000000000  | 0     | 0         |

**(B19) how many uploaded BOM edges would show a NUMBER in the tree** (a derived row keyed (child, parent, a root the tree knows)); the rest render `not derived — run Combine`:
  | project                                              | uploaded_edges | edges_a_tree_cell_can_read | bom_keys_on_2plus_rows | inbound_pairs_on_2plus_rows | other_source_rows |
  |------------------------------------------------------|----------------|----------------------------|------------------------|-----------------------------|-------------------|
  | Demo — Control Unit Supply Network                   | 13             | 13                         | 0                      | 0                           | 0                 |
  | Demo — Large Network (100 products, 1 000 suppliers) | 4868           | 4868                       | 0                      | 0                           | 0                 |
  | Demo — Large Network (100 products, 500 suppliers)   | 4852           | 4852                       | 0                      | 0                           | 0                 |
  | Project AA - ver3                                    | 396            | 396                        | 0                      | 0                           | 0                 |
  | Project AA - version 3                               | 396            | 396                        | 0                      | 0                           | 0                 |

**(B20) the derived rows behind the first branch of B16** (`DB366 (S14A) > WP1 > DSC71N > … > ASNA2050DCJ3208`) — exactly what those tree cells print:
  | project           | from_location     | to_location          | path_root    | level | bom_depth | rate | weighted             |
  |-------------------|-------------------|----------------------|--------------|-------|-----------|------|----------------------|
  | Project AA - ver3 | ASNA2050DCJ3208   | E539.14457.000.00    | DB366 (S14A) | 4     | 4         | 5    | 9.5824777549623545   |
  | Project AA - ver3 | ASNA2050DCJ3208   | E539.14459.000.00    | DB366 (S14A) | 4     | 4         | 3    | 5.7494866529774127   |
  | Project AA - ver3 | ASNA2050DCJ3208   | E539.15089.000.00    | DB366 (S14A) | 4     | 4         | 7    | 13.4154688569472963  |
  | Project AA - ver3 | ASNA2050DCJ3208   | E539.15112.000.00    | DB366 (S14A) | 4     | 4         | 8    | 15.3319644079397672  |
  | Project AA - ver3 | ASNA2050DCJ3208   | E539.15113.000.00    | DB366 (S14A) | 4     | 4         | 8    | 15.3319644079397672  |
  | Project AA - ver3 | ASNA2050DCJ3208   | E539.15274.000.00    | DB366 (S14A) | 4     | 4         | 18   | 34.4969199178644762  |
  | Project AA - ver3 | ASNA2050DCJ3208   | E539.15276.000.00    | DB366 (S14A) | 4     | 4         | 40   | 76.6598220396988360  |
  | Project AA - ver3 | ASNA2050DCJ3208   | E539.15277.000.00    | DB366 (S14A) | 4     | 4         | 40   | 76.6598220396988360  |
  | Project AA - ver3 | ASNA2050DCJ3208   | E539.15280.000.00    | DB366 (S14A) | 4     | 4         | 60   | 114.9897330595482540 |
  | Project AA - ver3 | ASNA2050DCJ3208   | E539.15283.000.00    | DB366 (S14A) | 4     | 4         | 50   | 95.8247775496235450  |
  | Project AA - ver3 | ASNA2050DCJ3208   | E539.15302.000.00    | DB366 (S14A) | 4     | 4         | 40   | 76.6598220396988360  |
  | Project AA - ver3 | ASNA2050DCJ3208   | E539.15807.000.00    | DB366 (S14A) | 4     | 4         | 3    | 5.7494866529774127   |
  | Project AA - ver3 | ASNA2050DCJ3208   | E539.15818.000.00    | DB366 (S14A) | 4     | 4         | 7    | 13.4154688569472963  |
  | Project AA - ver3 | ASNA2050DCJ3208   | E539.15819.000.00    | DB366 (S14A) | 4     | 4         | 6    | 11.4989733059548254  |
  | Project AA - ver3 | ASNA2050DCJ3208   | E539.15826.000.00    | DB366 (S14A) | 4     | 4         | 4    | 7.6659822039698836   |
  | Project AA - ver3 | DSC71N            | WP1                  | DB366 (S14A) | 1     | 1         | 1    | 1.9164955509924709   |
  | Project AA - ver3 | E539.14519.000.00 | E539.15112.000.00    | DB366 (S14A) | 4     | 4         | 1    | 1.9164955509924709   |
  | Project AA - ver3 | E539.14519.000.00 | E539.15113.000.00    | DB366 (S14A) | 4     | 4         | 1    | 1.9164955509924709   |
  | Project AA - ver3 | E539.15112.000.00 | E539.15112.000.11-SA | DB366 (S14A) | 3     | 3         | 1    | 1.9164955509924709   |
  | Project AA - ver3 | WP1               | DB366 (S14A)         | DB366 (S14A) | 0     | 0         | 1    | 1.9164955509924709   |

**(B21) the five largest engine-vs-derived gaps per project** (engine = Σ paths Π rate; derived = Σ `weighted` over the leaf's rows under that root ÷ root demand):
  | project                                              | root         | leaf                    | paths | engine_qty | derived_qty            | derived_rows | sum_weighted         | root_demand          |
  |------------------------------------------------------|--------------|-------------------------|-------|------------|------------------------|--------------|----------------------|----------------------|
  | Demo — Control Unit Supply Network                   | P-CONTROL    | M-CAP                   | 1     | 1.0        | 1.00000000000000000000 | 1            | 130.0000000000000000 | 130.0000000000000000 |
  | Demo — Control Unit Supply Network                   | P-CONTROL    | M-CONNECTOR             | 1     | 2.0        | 2.0000000000000000     | 1            | 260.0000000000000000 | 130.0000000000000000 |
  | Demo — Control Unit Supply Network                   | P-CONTROL    | M-HARNESS               | 1     | 1.0        | 1.00000000000000000000 | 1            | 130.0000000000000000 | 130.0000000000000000 |
  | Demo — Control Unit Supply Network                   | P-CONTROL    | M-LABEL                 | 1     | 1.0        | 1.00000000000000000000 | 1            | 130.0000000000000000 | 130.0000000000000000 |
  | Demo — Control Unit Supply Network                   | P-CONTROL    | M-MCU                   | 1     | 1.0        | 1.00000000000000000000 | 1            | 130.0000000000000000 | 130.0000000000000000 |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-088        | M-00001                 | 1     | 1.0        | 1.00000000000000000000 | 1            | 20.0000000000000000  | 20.0000000000000000  |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-043        | M-00001                 | 1     | 2.0        | 2.0000000000000000     | 1            | 40.0000000000000000  | 20.0000000000000000  |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-031        | M-00002                 | 1     | 4.0        | 4.0000000000000000     | 1            | 320.0000000000000000 | 80.0000000000000000  |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-021        | M-00002                 | 1     | 4.0        | 4.0000000000000000     | 1            | 320.0000000000000000 | 80.0000000000000000  |
  | Demo — Large Network (100 products, 1 000 suppliers) | P-007        | M-00003                 | 1     | 24.0       | 24.0000000000000000    | 1            | 480.0000000000000000 | 20.0000000000000000  |
  | Demo — Large Network (100 products, 500 suppliers)   | P-096        | M-00001                 | 1     | 2.0        | 2.0000000000000000     | 1            | 320.0000000000000000 | 160.0000000000000000 |
  | Demo — Large Network (100 products, 500 suppliers)   | P-063        | M-00002                 | 2     | 5.0        | 5.0000000000000000     | 2            | 800.0000000000000000 | 160.0000000000000000 |
  | Demo — Large Network (100 products, 500 suppliers)   | P-003        | M-00002                 | 1     | 16.0       | 16.0000000000000000    | 1            | 320.0000000000000000 | 20.0000000000000000  |
  | Demo — Large Network (100 products, 500 suppliers)   | P-017        | M-00002                 | 2     | 5.0        | 5.0000000000000000     | 2            | 600.0000000000000000 | 120.0000000000000000 |
  | Demo — Large Network (100 products, 500 suppliers)   | P-013        | M-00002                 | 1     | 6.0        | 6.0000000000000000     | 1            | 720.0000000000000000 | 120.0000000000000000 |
  | Project AA - ver3                                    | DB366 (S14A) | 01801-00312             | 1     | 42.0       | 42.0000000000000000    | 1            | 80.4928131416837778  | 1.9164955509924709   |
  | Project AA - ver3                                    | DB366 (S14A) | A321.S14A.ST8.G3.EPV3-1 | 1     | 1.0        | 1.00000000000000000000 | 1            | 1.9164955509924709   | 1.9164955509924709   |
  | Project AA - ver3                                    | DB366 (S14A) | A321.S14A.ST8.G3.EPV3-2 | 1     | 1.0        | 1.00000000000000000000 | 1            | 1.9164955509924709   | 1.9164955509924709   |
  | Project AA - ver3                                    | DB366 (S14A) | ABS0354-02              | 1     | 1.0        | 1.00000000000000000000 | 1            | 1.9164955509924709   | 1.9164955509924709   |
  | Project AA - ver3                                    | DB366 (S14A) | ABS0785D116C            | 1     | 1.0        | 1.00000000000000000000 | 1            | 1.9164955509924709   | 1.9164955509924709   |
  | Project AA - version 3                               | DB001 (V4)   | A1.001.V1.V2.V3-1       | 1     | 1.0        | 1.00000000000000000000 | 1            | 1.91649555099247090  | 1.91649555099247090  |
  | Project AA - version 3                               | DB001 (V4)   | A1.001.V1.V2.V3-2       | 1     | 1.0        | 1.00000000000000000000 | 1            | 1.91649555099247090  | 1.91649555099247090  |
  | Project AA - version 3                               | DB001 (V4)   | ABS001-02               | 1     | 1.0        | 1.00000000000000000000 | 1            | 1.91649555099247090  | 1.91649555099247090  |
  | Project AA - version 3                               | DB001 (V4)   | ABS002                  | 1     | 1.0        | 1.00000000000000000000 | 1            | 1.91649555099247090  | 1.91649555099247090  |
  | Project AA - version 3                               | DB001 (V4)   | ABS003                  | 1     | 1.0        | 1.00000000000000000000 | 1            | 1.91649555099247090  | 1.91649555099247090  |

### Audit 2026-09-29 · A — which WRITER produced the graph every page reads
<!-- at 2026-12-23T17:22:08.430Z -->


**(A1) the stored graph, per project, and whether the CURRENT writer produced it** — `mt_rows_not_current_writer` counts multi-tier rows whose `level` differs from `bom_depth`, which `rebuild_supply_chain_lanes` (`20260924000001`) cannot produce:
  | project                                              | bom_level | scd_rows | mt_rows | mt_rows_not_current_writer | graph_written    | sources_last_touched | scd_hashed |
  |------------------------------------------------------|-----------|----------|---------|----------------------------|------------------|----------------------|------------|
  | Aumovio                                              | single    | 2575     | 2575    | 2575                       | 2026-09-15 16:55 | 2026-09-15 16:53     | 2575       |
  | Demo — Control Unit Supply Network                   | multi     | 23       | 26      | 0                          | 2026-11-04 18:18 | 2026-11-04 18:18     | 0          |
  | Demo — Large Network (100 products, 1 000 suppliers) | multi     | 6958     | 8114    | 0                          | 2026-11-06 12:50 | 2026-11-06 12:50     | 0          |
  | Demo — Large Network (100 products, 500 suppliers)   | multi     | 6915     | 8093    | 0                          | 2026-11-12 14:07 | 2026-11-12 14:07     | 0          |
  | Example — 1P/2M/3S                                   | single    | 6        | 6       | 6                          | 2026-07-12 02:00 | 2026-07-12 02:00     | 0          |
  | Project AA - ver3                                    | multi     | 501      | 718     | 0                          | 2026-09-29 10:57 | 2026-07-05 20:22     | 16         |
  | Project AA - version 3                               | multi     | 517      | 718     | 0                          | 2026-10-21 12:37 | 2026-10-12 10:15     | 0          |
  | Project TRON - version 2                             | single    | 1251     | 1251    | 0                          | 2026-10-27 16:23 | 2026-10-27 16:23     | 0          |
  | Test_MTS                                             | single    | 7        | 7       | 0                          | 2026-09-29 09:19 | 2026-09-29 09:19     | 0          |
  | Test_Simulation                                      | single    | 7        | 7       | 0                          | 2026-09-22 21:32 | 2026-09-22 21:32     | 7          |

- **2 of 10 project(s) with a graph hold multi-tier rows the current writer did not write.**

### Audit 2026-09-29 · B — lane share and primary supplier: stored row vs tier-2 recomputed
<!-- at 2026-12-23T17:22:10.028Z -->


**(B1) the inbound lane: the graph's rows against `inbound_logistics`, and the stored share against the share recomputed now:**
  | project                                              | src_lanes | graph_lanes | src_not_in_graph | graph_not_in_src | duplicated_in_graph | share_disagrees | share_is_retired_rule |
  |------------------------------------------------------|-----------|-------------|------------------|------------------|---------------------|-----------------|-----------------------|
  | Aumovio                                              | 367       | 367         | 0                | 0                | 0                   | 0               | 0                     |
  | Demo — Control Unit Supply Network                   | 11        | 11          | 0                | 0                | 0                   | 0               | 0                     |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3054      | 3054        | 0                | 0                | 0                   | 0               | 0                     |
  | Demo — Large Network (100 products, 500 suppliers)   | 3067      | 3067        | 0                | 0                | 0                   | 0               | 0                     |
  | Example — 1P/2M/3S                                   | 3         | 3           | 0                | 0                | 0                   | 0               | 0                     |
  | Project AA - ver3                                    | 321       | 321         | 0                | 0                | 0                   | 0               | 0                     |
  | Project AA - version 3                               | 321       | 321         | 0                | 0                | 0                   | 0               | 0                     |
  | Project TRON - version 2                             | 635       | 635         | 0                | 0                | 0                   | 0               | 0                     |
  | Test_MTS                                             | 4         | 4           | 0                | 0                | 0                   | 0               | 0                     |
  | Test_Simulation                                      | 4         | 4           | 0                | 0                | 0                   | 0               | 0                     |

**(B2) the primary supplier of every multi-sourced material — the stored graph's highest-share lane against the current rule's:**
  | project                                              | multi_sourced_materials | not_in_graph | primary_disagrees |
  |------------------------------------------------------|-------------------------|--------------|-------------------|
  | Demo — Control Unit Supply Network                   | 1                       | 0            | 0                 |
  | Demo — Large Network (100 products, 1 000 suppliers) | 980                     | 0            | 0                 |
  | Demo — Large Network (100 products, 500 suppliers)   | 1005                    | 0            | 0                 |
  | Example — 1P/2M/3S                                   | 1                       | 0            | 0                 |
  | Project AA - ver3                                    | 35                      | 0            | 0                 |
  | Project AA - version 3                               | 35                      | 0            | 0                 |
  | Project TRON - version 2                             | 73                      | 0            | 0                 |
  | Test_MTS                                             | 1                       | 0            | 0                 |
  | Test_Simulation                                      | 1                       | 0            | 0                 |

**(B3) the outbound lane: the stored `sourcing_ratio`/`weighted` against the current rule (weekly volume, share of product demand):**
  | project                                              | src_lanes | graph_lanes | src_not_in_graph | graph_not_in_src | share_disagrees | weekly_volume_disagrees |
  |------------------------------------------------------|-----------|-------------|------------------|------------------|-----------------|-------------------------|
  | Aumovio                                              | 6         | 6           | 0                | 0                | 0               | 0                       |
  | Demo — Control Unit Supply Network                   | 2         | 2           | 0                | 0                | 0               | 0                       |
  | Demo — Large Network (100 products, 1 000 suppliers) | 192       | 192         | 0                | 0                | 0               | 0                       |
  | Demo — Large Network (100 products, 500 suppliers)   | 174       | 174         | 0                | 0                | 0               | 0                       |
  | Example — 1P/2M/3S                                   | 1         | 1           | 0                | 0                | 0               | 0                       |
  | Project AA - ver3                                    | 1         | 1           | 0                | 0                | 0               | 0                       |
  | Project AA - version 3                               | 1         | 1           | 0                | 0                | 0               | 0                       |
  | Project TRON - version 2                             | 17        | 17          | 0                | 0                | 0               | 0                       |
  | Test_MTS                                             | 1         | 1           | 0                | 0                | 0               | 0                       |
  | Test_Simulation                                      | 1         | 1           | 0                | 0                | 0               | 0                       |

### Audit 2026-09-29 · C — labels against the rows they describe
<!-- at 2026-12-23T17:22:16.381Z -->


**(C1) `projects.bom_level` against the BOM rows** — every reader that branches on the label (`get_project_datasets`, `datamap.py`, the Supplier stage before D178) reads the table the label names:
  | project                                              | bom_level | single_rows | multi_rows | verdict            |
  |------------------------------------------------------|-----------|-------------|------------|--------------------|
  | Aumovio                                              | single    | 2202        | 0          | agrees (or no BOM) |
  | Demo — Control Unit Supply Network                   | multi     | 0           | 13         | agrees (or no BOM) |
  | Demo — Large Network (100 products, 1 000 suppliers) | multi     | 0           | 4868       | agrees (or no BOM) |
  | Demo — Large Network (100 products, 500 suppliers)   | multi     | 0           | 4852       | agrees (or no BOM) |
  | Example — 1P/2M/3S                                   | single    | 2           | 0          | agrees (or no BOM) |
  | Project AA - ver3                                    | multi     | 0           | 396        | agrees (or no BOM) |
  | Project AA - version 3                               | multi     | 0           | 396        | agrees (or no BOM) |
  | Project TRON - version 2                             | single    | 599         | 0          | agrees (or no BOM) |
  | Test_MTS                                             | single    | 2           | 0          | agrees (or no BOM) |
  | Test_Simulation                                      | single    | 2           | 0          | agrees (or no BOM) |

**(C2) `node_list`'s stored `echelon`/`bom_depth`/`node_type` against `classify_node_echelon`/`node_bom_depth`/`classify_node_type` evaluated now over the stored graph:**
  | project                                              | node_list_rows | echelon_stale | bom_depth_stale | node_type_stale |
  |------------------------------------------------------|----------------|---------------|-----------------|-----------------|
  | Aumovio                                              | 439            | 0             | 0               | 0               |
  | Demo — Control Unit Supply Network                   | 27             | 0             | 0               | 0               |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3826           | 0             | 0               | 0               |
  | Demo — Large Network (100 products, 500 suppliers)   | 3319           | 0             | 0               | 0               |
  | Example — 1P/2M/3S                                   | 7              | 0             | 3               | 0               |
  | Project AA - ver3                                    | 294            | 0             | 0               | 0               |
  | Project AA - version 3                               | 295            | 0             | 0               | 0               |
  | Project TRON - version 2                             | 639            | 0             | 0               | 0               |
  | Test_MTS                                             | 8              | 0             | 0               | 0               |
  | Test_Simulation                                      | 8              | 0             | 0               | 0               |

**(C3) `node_list` against the node set of both edge tables:**
  | project                                              | graph_nodes | node_list_rows | graph_not_in_node_list | node_list_not_in_graph |
  |------------------------------------------------------|-------------|----------------|------------------------|------------------------|
  | Aumovio                                              | 439         | 439            | 0                      | 0                      |
  | Demo — Control Unit Supply Network                   | 27          | 27             | 0                      | 0                      |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3826        | 3826           | 0                      | 0                      |
  | Demo — Large Network (100 products, 500 suppliers)   | 3319        | 3319           | 0                      | 0                      |
  | Example — 1P/2M/3S                                   | 7           | 7              | 0                      | 0                      |
  | Project AA - ver3                                    | 294         | 294            | 0                      | 0                      |
  | Project AA - version 3                               | 295         | 295            | 0                      | 0                      |
  | Project TRON - version 2                             | 639         | 639            | 0                      | 0                      |
  | Test_MTS                                             | 8           | 8              | 0                      | 0                      |
  | Test_Simulation                                      | 8           | 8              | 0                      | 0                      |

### Audit 2026-09-29 · D — reads that can silently truncate: per-project rows against PostgREST's cap
<!-- at 2026-12-23T17:22:33.017Z -->

- PostgREST `max_rows` = **10000**
  | project                                              | supply_chain_data | multi_tier | node_list | bom_single_level | bom_multi_level | inbound_logistics | materials | network_nodes | network_edges |
  |------------------------------------------------------|-------------------|------------|-----------|------------------|-----------------|-------------------|-----------|---------------|---------------|
  | Aumovio                                              | 2575              | 2575       | 439       | 2202             | 0               | 367               | 367       | 810           | 958           |
  | Demo — Control Unit Supply Network                   | 23                | 26         | 27        | 0                | 13              | 11                | 10        | 41            | 45            |
  | Demo — Large Network (100 products, 1 000 suppliers) | 6958              | 8114       | 3826      | 0                | 4868            | 3054              | 1800      | 3101          | 5207          |
  | Demo — Large Network (100 products, 500 suppliers)   | 6915              | 8093       | 3319      | 0                | 4852            | 3067              | 1800      | 1551          | 2595          |
  | Example — 1P/2M/3S                                   | 6                 | 6          | 7         | 2                | 0               | 3                 | 2         | 0             | 0             |
  | Project AA - ver3                                    | 501               | 718        | 294       | 0                | 396             | 321               | 195       | 1385          | 2129          |
  | Project AA - version 3                               | 517               | 718        | 295       | 0                | 396             | 321               | 195       | 1385          | 2129          |
  | Project TRON - version 2                             | 1251              | 1251       | 639       | 599              | 0               | 635               | 560       | 0             | 0             |
  | Test_MTS                                             | 7                 | 7          | 8         | 2                | 0               | 4                 | 2         | 0             | 0             |
  | Test_Simulation                                      | 7                 | 7          | 8         | 2                | 0               | 4                 | 2         | 0             | 0             |

- **0 (project, table) pair(s) exceed `max_rows`**: none

### Audit 2026-09-29 · E — repository vs production: migrations and edge functions
<!-- at 2026-12-23T17:22:34.565Z -->

- repository: **418** versions · production ledger: **418**
- in the repository, NOT applied: **0** 
- applied, NOT in the repository: **0** 
- `_shared` last changed: 2026-12-23T08:49:13.000Z
  | slug                              | live_build       | source_commit    | verdict                          |
  |-----------------------------------|------------------|------------------|----------------------------------|
  | agent-apply                       | 2026-12-23T17:16 | 2026-12-21T01:09 | current                          |
  | api                               | 2026-12-23T15:09 | 2026-10-12T11:48 | current                          |
  | calculate-network-science-metrics | 2026-12-23T17:16 | 2026-10-27T12:11 | current                          |
  | calculate-node-prominence         | 2026-12-23T17:16 | 2026-10-01T09:27 | current                          |
  | combine-project                   | 2026-12-23T17:16 | 2026-10-01T15:19 | current                          |
  | delete-project                    | 2026-12-23T17:16 | 2026-09-22T22:40 | current                          |
  | geocode-locations                 | 2026-12-23T17:16 | 2026-06-09T23:51 | current                          |
  | ingest-file                       | 2026-12-23T17:16 | 2026-09-17T02:36 | current                          |
  | predict-critical-nodes            | 2026-12-23T17:16 | 2026-10-09T17:38 | current                          |
  | project-ai-chat                   | 2026-12-23T17:15 | 2026-12-23T17:11 | current                          |
  | project-ai-health                 | 2026-12-23T17:16 | 2026-09-05T07:21 | current                          |
  | report-render                     | 2026-12-23T15:09 | 2026-09-14T11:43 | current                          |
  | session-mint                      | 2026-12-23T17:16 | 2026-09-19T21:18 | current                          |
  | sim-command                       | 2026-12-23T15:09 | 2026-10-01T11:40 | current                          |
  | get-mapbox-token                  | 2026-03-17T01:36 | 2026-06-09T23:51 | LIVE BUILD OLDER THAN ITS SOURCE |
  | ingest-bom-multi-level            | 2026-03-17T01:36 | 2026-09-17T09:11 | LIVE BUILD OLDER THAN ITS SOURCE |
  | ingest-inbound-logistics          | 2026-03-17T01:36 | 2026-09-17T09:11 | LIVE BUILD OLDER THAN ITS SOURCE |
  | ingest-outbound-logistics         | 2026-03-17T01:36 | 2026-09-17T09:11 | LIVE BUILD OLDER THAN ITS SOURCE |
  | calculate                         | 2025-08-25T17:16 |                  | LIVE, NO SOURCE                  |
  | combine-project-into-supply-chain | 2026-03-17T01:36 |                  | LIVE, NO SOURCE                  |
  | delete-simulation-job             | 2026-03-17T01:36 |                  | LIVE, NO SOURCE                  |
  | external-simulation-processor     | 2026-03-17T01:36 |                  | LIVE, NO SOURCE                  |
  | get-multi-tier-network-data       | 2026-03-17T01:36 |                  | LIVE, NO SOURCE                  |
  | simulation-availability-checker   | 2026-03-17T01:36 |                  | LIVE, NO SOURCE                  |
  | simulation-cache-manager          | 2026-03-17T01:36 |                  | LIVE, NO SOURCE                  |
  | simulation-runner                 | 2026-03-17T01:36 |                  | LIVE, NO SOURCE                  |
  | simulation-status                 | 2026-03-17T01:36 |                  | LIVE, NO SOURCE                  |
  | test-prominence                   | 2026-03-17T01:36 |                  | LIVE, NO SOURCE                  |

**(D2) each project's latest completed run: materials/products the engine simulated (`run_item_series`) against the project's BOM now** — series exist only for a 1-replication `full_debug` run (`scsim_bridge.py`), so a 0 here says nothing about coverage:
  | project                                            | code_version             | run_date   | run_materials | run_products | bom_materials_now | bom_single_products_now | bom_single_rows_now | inbound_rows_now |
  |----------------------------------------------------|--------------------------|------------|---------------|--------------|-------------------|-------------------------|---------------------|------------------|
  | Aumovio                                            | scsim-0.8.1+d5de1f446e99 | 2026-10-27 | 0             | 0            | 367               | 6                       | 2202                | 367              |
  | Demo — Control Unit Supply Network                 | scsim-0.8.3+a9b1181753c3 | 2026-12-03 | 0             | 0            | 13                | 0                       | 0                   | 11               |
  | Demo — Large Network (100 products, 500 suppliers) | scsim-0.8.3+a9b1181753c3 | 2026-11-12 | 0             | 0            | 2694              | 0                       | 0                   | 3067             |
  | Example — 1P/2M/3S                                 | scsim-0.2.1              | 2026-07-12 | 0             | 0            | 2                 | 1                       | 2                   | 3                |
  | Project AA - version 3                             | scsim-0.8.3+a9b1181753c3 | 2026-11-10 | 0             | 0            | 260               | 0                       | 0                   | 321              |
  | Project TRON - version 2                           | scsim-0.8.3+3a5c01d64236 | 2026-10-28 | 0             | 0            | 560               | 17                      | 599                 | 635              |
  | Test_MTS                                           | scsim-0.8.3+a9b1181753c3 | 2026-11-10 | 0             | 0            | 2                 | 1                       | 2                   | 4                |
  | Test_Simulation                                    | scsim-0.8.0+614aa934e872 | 2026-10-20 | 0             | 0            | 2                 | 1                       | 2                   | 4                |

### Audit 2026-09-29 · F — one tier-2 value, several rules: where the rows make the rules disagree
<!-- at 2026-12-23T17:22:37.510Z -->


**(F1) BOM rows whose consumption rate is NULL or ≤ 0** — lane writer reads 0, engine and grid read 1.0:
  | project                                              | tbl              | rows | rate_null | rate_zero_or_negative |
  |------------------------------------------------------|------------------|------|-----------|-----------------------|
  | Aumovio                                              | bom_single_level | 2202 | 0         | 0                     |
  | Demo — Control Unit Supply Network                   | bom_multi_level  | 13   | 0         | 0                     |
  | Demo — Large Network (100 products, 1 000 suppliers) | bom_multi_level  | 4868 | 0         | 0                     |
  | Demo — Large Network (100 products, 500 suppliers)   | bom_multi_level  | 4852 | 0         | 0                     |
  | Example — 1P/2M/3S                                   | bom_single_level | 2    | 0         | 0                     |
  | Project AA - ver3                                    | bom_multi_level  | 396  | 0         | 0                     |
  | Project AA - version 3                               | bom_multi_level  | 396  | 0         | 0                     |
  | Project TRON - version 2                             | bom_single_level | 599  | 0         | 0                     |
  | Test_MTS                                             | bom_single_level | 2    | 0         | 0                     |
  | Test_Simulation                                      | bom_single_level | 2    | 0         | 0                     |

**(F2) inbound lanes: NULL economics, and `lead_time_unit` values the Supplier grid ignores** (`lt_unit_not_week` rows render 7× wrong or better on the grid, correctly in the engine):
  | project                                              | inbound_rows | all_three_null | lead_time_null | price_null | lt_unit_null | lt_unit_week | lt_unit_not_week | lt_units | untrimmed_ids |
  |------------------------------------------------------|--------------|----------------|----------------|------------|--------------|--------------|------------------|----------|---------------|
  | Aumovio                                              | 367          | 0              | 0              | 0          | 367          | 0            | 0                |          | 0             |
  | Demo — Control Unit Supply Network                   | 11           | 0              | 0              | 0          | 11           | 0            | 0                |          | 0             |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3054         | 0              | 0              | 0          | 3054         | 0            | 0                |          | 0             |
  | Demo — Large Network (100 products, 500 suppliers)   | 3067         | 0              | 0              | 0          | 3067         | 0            | 0                |          | 0             |
  | Example — 1P/2M/3S                                   | 3            | 0              | 0              | 0          | 3            | 0            | 0                |          | 0             |
  | Project AA - ver3                                    | 321          | 23             | 150            | 23         | 321          | 0            | 0                |          | 0             |
  | Project AA - version 3                               | 321          | 16             | 16             | 23         | 16           | 305          | 0                | week     | 0             |
  | Project TRON - version 2                             | 635          | 0              | 0              | 0          | 0            | 635          | 0                | week     | 0             |
  | Test_MTS                                             | 4            | 0              | 0              | 0          | 0            | 4            | 0                | week     | 0             |
  | Test_Simulation                                      | 4            | 0              | 0              | 0          | 0            | 4            | 0                | week     | 0             |

**(F3) weekly demand per product: `products.demand_mean` against the outbound sum (engine vs lane writer), and the outbound sum against the per-row average (the grid's placeholder basis):**
  | project                                              | products_with_outbound | with_demand_mean | demand_mean_ne_outbound_sum | products_with_several_customers | grid_avg_ne_sum |
  |------------------------------------------------------|------------------------|------------------|-----------------------------|---------------------------------|-----------------|
  | Aumovio                                              | 6                      | 6                | 6                           | 0                               | 0               |
  | Demo — Control Unit Supply Network                   | 1                      | 1                | 0                           | 1                               | 1               |
  | Demo — Large Network (100 products, 1 000 suppliers) | 100                    | 100              | 9                           | 68                              | 68              |
  | Demo — Large Network (100 products, 500 suppliers)   | 100                    | 100              | 7                           | 55                              | 55              |
  | Example — 1P/2M/3S                                   | 1                      | 1                | 0                           | 0                               | 0               |
  | Project AA - ver3                                    | 1                      | 0                | 0                           | 0                               | 0               |
  | Project AA - version 3                               | 1                      | 0                | 0                           | 0                               | 0               |
  | Project TRON - version 2                             | 17                     | 0                | 0                           | 0                               | 0               |
  | Test_MTS                                             | 1                      | 0                | 0                           | 0                               | 0               |
  | Test_Simulation                                      | 1                      | 0                | 0                           | 0                               | 0               |

**(F4) `plant_name` on tier-2 rows against `projects.plant_name`** — every ETL join is on plant, so a row on another plant is a separate graph:
  | project                                              | project_plant   | distinct_plants_in_rows | rows_not_on_project_plant | in_tables                            |
  |------------------------------------------------------|-----------------|-------------------------|---------------------------|--------------------------------------|
  | Aumovio                                              | Aumovio Plant   | 1                       | 0                         |                                      |
  | Demo — Control Unit Supply Network                   | Stuttgart Plant | 1                       | 0                         |                                      |
  | Demo — Large Network (100 products, 1 000 suppliers) | Stuttgart Plant | 1                       | 0                         |                                      |
  | Demo — Large Network (100 products, 500 suppliers)   | Stuttgart Plant | 1                       | 0                         |                                      |
  | Example — 1P/2M/3S                                   | Example Plant   | 1                       | 0                         |                                      |
  | Project AA - ver3                                    | Plant AA        | 2                       | 980                       | bom_multi,inbound,node_list,outbound |
  | Project AA - version 3                               | PLANT-02        | 1                       | 0                         |                                      |
  | Project TRON - version 2                             | TRON            | 1                       | 0                         |                                      |
  | Test_MTS                                             | MTS Plant       | 1                       | 0                         |                                      |
  | Test_Simulation                                      | Test Plant      | 1                       | 0                         |                                      |

**(F5) ids used by a lane or BOM with no master row** — `ensure_item_masters` reads inbound, `bom_single_level` and outbound, never `bom_multi_level`, and never writes `customers`:
  | project                                              | bom_multi_ids_no_master | customers_no_master | suppliers_no_master |
  |------------------------------------------------------|-------------------------|---------------------|---------------------|
  | Aumovio                                              | 0                       | 0                   | 0                   |
  | Demo — Control Unit Supply Network                   | 3                       | 2                   | 0                   |
  | Demo — Large Network (100 products, 1 000 suppliers) | 901                     | 25                  | 0                   |
  | Demo — Large Network (100 products, 500 suppliers)   | 894                     | 25                  | 0                   |
  | Example — 1P/2M/3S                                   | 0                       | 0                   | 0                   |
  | Project AA - ver3                                    | 65                      | 0                   | 0                   |
  | Project AA - version 3                               | 65                      | 1                   | 0                   |
  | Project TRON - version 2                             | 0                       | 1                   | 0                   |
  | Test_MTS                                             | 0                       | 1                   | 0                   |
  | Test_Simulation                                      | 0                       | 1                   | 0                   |

**(F6) critical-node state on the lane rows (erased by every rebuild) against the analysis store and `node_list`:**
  | project                                              | scd_critical_rows | scd_scored_rows | analysis_runs | node_list_critical |
  |------------------------------------------------------|-------------------|-----------------|---------------|--------------------|
  | Aumovio                                              | 505               | 2575            | 14            | 432                |
  | Demo — Control Unit Supply Network                   | 0                 | 0               | 7             | 0                  |
  | Demo — Large Network (100 products, 1 000 suppliers) | 0                 | 0               | 0             | 0                  |
  | Demo — Large Network (100 products, 500 suppliers)   | 0                 | 0               | 3             | 0                  |
  | Example — 1P/2M/3S                                   | 0                 | 0               | 1             | 0                  |
  | Project AA - ver3                                    | 16                | 16              | 5             | 0                  |
  | Project AA - version 3                               | 0                 | 0               | 10            | 222                |
  | Project TRON - version 2                             | 0                 | 0               | 11            | 0                  |
  | Test_MTS                                             | 0                 | 0               | 1             | 0                  |
  | Test_Simulation                                      | 1                 | 7               | 2             | 0                  |

**(F7) `network_edges` rows that repeat a (source, target) pair** — each inflates degree and weighted centrality:
  | project                                              | edges | duplicate_edges |
  |------------------------------------------------------|-------|-----------------|
  | Aumovio                                              | 958   | 0               |
  | Demo — Control Unit Supply Network                   | 45    | 0               |
  | Demo — Large Network (100 products, 1 000 suppliers) | 5207  | 0               |
  | Demo — Large Network (100 products, 500 suppliers)   | 2595  | 0               |
  | Project AA - ver3                                    | 2129  | 0               |
  | Project AA - version 3                               | 2129  | 0               |

**(F8) every non-internal trigger on `projects` and the lane tables** — is `auto_combine_on_completion` attached to anything?
  | tbl                          | tgname                                    | fn                                           | state   |
  |------------------------------|-------------------------------------------|----------------------------------------------|---------|
  | bom_multi_level              | audit_bom_multi_level_delete              | audit_tier_write                             | enabled |
  | bom_multi_level              | audit_bom_multi_level_insert              | audit_tier_write                             | enabled |
  | bom_multi_level              | audit_bom_multi_level_update              | audit_tier_write                             | enabled |
  | bom_multi_level              | bom_ml_completion_del                     | update_project_completion_stmt               | enabled |
  | bom_multi_level              | bom_ml_completion_ins                     | update_project_completion_stmt               | enabled |
  | bom_multi_level              | bom_ml_completion_upd                     | update_project_completion_stmt               | enabled |
  | bom_multi_level              | bom_ml_plant_match                        | ensure_dataset_plant_matches_project         | enabled |
  | bom_multi_level              | graph_state_touch_del                     | _graph_state_touch_del                       | enabled |
  | bom_multi_level              | graph_state_touch_ins                     | _graph_state_touch_ins                       | enabled |
  | bom_multi_level              | graph_state_touch_upd                     | _graph_state_touch_upd                       | enabled |
  | bom_multi_level              | trg_bom_multi_level_rebuild_lanes_del     | auto_rebuild_supply_chain_lanes              | enabled |
  | bom_multi_level              | trg_bom_multi_level_rebuild_lanes_ins     | auto_rebuild_supply_chain_lanes              | enabled |
  | bom_multi_level              | trg_bom_multi_level_rebuild_lanes_upd     | auto_rebuild_supply_chain_lanes              | enabled |
  | bom_multi_level              | update_bom_ml_updated_at                  | update_updated_at_column                     | enabled |
  | bom_single_level             | audit_bom_single_level_delete             | audit_tier_write                             | enabled |
  | bom_single_level             | audit_bom_single_level_insert             | audit_tier_write                             | enabled |
  | bom_single_level             | audit_bom_single_level_update             | audit_tier_write                             | enabled |
  | bom_single_level             | bom_sl_completion_del                     | update_project_completion_stmt               | enabled |
  | bom_single_level             | bom_sl_completion_ins                     | update_project_completion_stmt               | enabled |
  | bom_single_level             | bom_sl_completion_upd                     | update_project_completion_stmt               | enabled |
  | bom_single_level             | bom_sl_plant_match                        | ensure_dataset_plant_matches_project         | enabled |
  | bom_single_level             | graph_state_touch_del                     | _graph_state_touch_del                       | enabled |
  | bom_single_level             | graph_state_touch_ins                     | _graph_state_touch_ins                       | enabled |
  | bom_single_level             | graph_state_touch_upd                     | _graph_state_touch_upd                       | enabled |
  | bom_single_level             | trg_bom_single_level_rebuild_lanes_del    | auto_rebuild_supply_chain_lanes              | enabled |
  | bom_single_level             | trg_bom_single_level_rebuild_lanes_ins    | auto_rebuild_supply_chain_lanes              | enabled |
  | bom_single_level             | trg_bom_single_level_rebuild_lanes_upd    | auto_rebuild_supply_chain_lanes              | enabled |
  | bom_single_level             | update_bom_sl_updated_at                  | update_updated_at_column                     | enabled |
  | inbound_logistics            | audit_inbound_logistics_delete            | audit_tier_write                             | enabled |
  | inbound_logistics            | audit_inbound_logistics_insert            | audit_tier_write                             | enabled |
  | inbound_logistics            | audit_inbound_logistics_update            | audit_tier_write                             | enabled |
  | inbound_logistics            | graph_state_touch_del                     | _graph_state_touch_del                       | enabled |
  | inbound_logistics            | graph_state_touch_ins                     | _graph_state_touch_ins                       | enabled |
  | inbound_logistics            | graph_state_touch_upd                     | _graph_state_touch_upd                       | enabled |
  | inbound_logistics            | inbound_completion_del                    | update_project_completion_stmt               | enabled |
  | inbound_logistics            | inbound_completion_ins                    | update_project_completion_stmt               | enabled |
  | inbound_logistics            | inbound_completion_upd                    | update_project_completion_stmt               | enabled |
  | inbound_logistics            | inbound_plant_match                       | ensure_dataset_plant_matches_project         | enabled |
  | inbound_logistics            | trg_inbound_logistics_rebuild_lanes_del   | auto_rebuild_supply_chain_lanes              | enabled |
  | inbound_logistics            | trg_inbound_logistics_rebuild_lanes_ins   | auto_rebuild_supply_chain_lanes              | enabled |
  | inbound_logistics            | trg_inbound_logistics_rebuild_lanes_upd   | auto_rebuild_supply_chain_lanes              | enabled |
  | inbound_logistics            | update_inbound_updated_at                 | update_updated_at_column                     | enabled |
  | outbound_logistics           | audit_outbound_logistics_delete           | audit_tier_write                             | enabled |
  | outbound_logistics           | audit_outbound_logistics_insert           | audit_tier_write                             | enabled |
  | outbound_logistics           | audit_outbound_logistics_update           | audit_tier_write                             | enabled |
  | outbound_logistics           | graph_state_touch_del                     | _graph_state_touch_del                       | enabled |
  | outbound_logistics           | graph_state_touch_ins                     | _graph_state_touch_ins                       | enabled |
  | outbound_logistics           | graph_state_touch_upd                     | _graph_state_touch_upd                       | enabled |
  | outbound_logistics           | outbound_completion_del                   | update_project_completion_stmt               | enabled |
  | outbound_logistics           | outbound_completion_ins                   | update_project_completion_stmt               | enabled |
  | outbound_logistics           | outbound_completion_upd                   | update_project_completion_stmt               | enabled |
  | outbound_logistics           | outbound_plant_match                      | ensure_dataset_plant_matches_project         | enabled |
  | outbound_logistics           | trg_outbound_logistics_rebuild_lanes_del  | auto_rebuild_supply_chain_lanes              | enabled |
  | outbound_logistics           | trg_outbound_logistics_rebuild_lanes_ins  | auto_rebuild_supply_chain_lanes              | enabled |
  | outbound_logistics           | trg_outbound_logistics_rebuild_lanes_upd  | auto_rebuild_supply_chain_lanes              | enabled |
  | outbound_logistics           | update_outbound_updated_at                | update_updated_at_column                     | enabled |
  | projects                     | auto_calculate_metrics_on_completion      | auto_calculate_network_metrics_on_completion | enabled |
  | projects                     | projects_owner_membership                 | project_owner_membership                     | enabled |
  | projects                     | set_project_defaults_trigger              | set_project_defaults                         | enabled |
  | projects                     | trg_create_policy_defaults                | create_default_policy_defaults               | enabled |
  | projects                     | trg_projects_set_defaults                 | set_project_defaults                         | enabled |
  | projects                     | trg_set_project_defaults                  | set_project_defaults                         | enabled |
  | projects                     | trg_tenant_allowance                      | projects_enforce_org_allowance               | enabled |
  | projects                     | update_projects_updated_at                | update_updated_at_column                     | enabled |
  | supply_chain_data            | audit_supply_chain_data_delete            | audit_tier_write                             | enabled |
  | supply_chain_data            | audit_supply_chain_data_insert            | audit_tier_write                             | enabled |
  | supply_chain_data            | audit_supply_chain_data_update            | audit_tier_write                             | enabled |
  | supply_chain_data            | trg_scd_auto_refresh_node_list_del        | auto_refresh_node_list_on_lane_change        | enabled |
  | supply_chain_data            | trg_scd_auto_refresh_node_list_ins        | auto_refresh_node_list_on_lane_change        | enabled |
  | supply_chain_data            | trg_scd_auto_refresh_node_list_upd        | auto_refresh_node_list_on_lane_change        | enabled |
  | supply_chain_data            | trg_supply_chain_data_set_defaults        | set_supply_chain_data_defaults               | enabled |
  | supply_chain_data            | update_supply_chain_data_updated_at       | update_updated_at_column                     | enabled |
  | supply_chain_data_multi_tier | audit_supply_chain_data_multi_tier_delete | audit_tier_write                             | enabled |
  | supply_chain_data_multi_tier | audit_supply_chain_data_multi_tier_insert | audit_tier_write                             | enabled |
  | supply_chain_data_multi_tier | audit_supply_chain_data_multi_tier_update | audit_tier_write                             | enabled |
  | supply_chain_data_multi_tier | set_sc_multi_tier_defaults                | set_supply_chain_data_defaults               | enabled |
  | supply_chain_data_multi_tier | trg_scdmt_auto_refresh_node_list_del      | auto_refresh_node_list_on_lane_change        | enabled |
  | supply_chain_data_multi_tier | trg_scdmt_auto_refresh_node_list_ins      | auto_refresh_node_list_on_lane_change        | enabled |
  | supply_chain_data_multi_tier | trg_scdmt_auto_refresh_node_list_upd      | auto_refresh_node_list_on_lane_change        | enabled |

**(F9) `projects.bom_level` values** — DataManager writes `multi`, the admin editor writes and tests for `multi_level`, and there is no CHECK:
  | bom_level | projects |
  |-----------|----------|
  | multi     | 5        |
  | single    | 5        |

### Audit 2026-09-29 · G — 'primary supplier' and 'demand model', each answered by three authors
<!-- at 2026-12-23T17:22:50.052Z -->


**(G1) multi-sourced materials whose ENGINE primary (cheapest link) differs from the GRID's suggested primary (highest volume); and the ONE supplier the `supplier:primary` stress preset disrupts, against how many materials the engine actually orders from it:**
  | project                                              | multi_sourced_materials | engine_ne_grid | stress_primary | materials_engine_orders_from_stress_primary | materials_stress_primary_supplies |
  |------------------------------------------------------|-------------------------|----------------|----------------|---------------------------------------------|-----------------------------------|
  | Demo — Control Unit Supply Network                   | 1                       | 0              | S-FAST         | 1                                           | 1                                 |
  | Demo — Large Network (100 products, 1 000 suppliers) | 980                     | 567            | S-0034         | 5                                           | 7                                 |
  | Demo — Large Network (100 products, 500 suppliers)   | 1005                    | 565            | S-0002         | 10                                          | 20                                |
  | Example — 1P/2M/3S                                   | 1                       | 0              | S1             | 1                                           | 1                                 |
  | Project AA - ver3                                    | 35                      | 27             | AHG            | 8                                           | 27                                |
  | Project AA - version 3                               | 35                      | 33             | SUP-028        | 0                                           | 6                                 |
  | Project TRON - version 2                             | 73                      | 0              | SUP-001        | 182                                         | 216                               |
  | Test_MTS                                             | 1                       | 0              | S001           | 1                                           | 1                                 |
  | Test_Simulation                                      | 1                       | 0              | S001           | 1                                           | 1                                 |

**(G2) products with no `demand_distribution` (the engine takes the SCENARIO's kind for them, the Data Map says triangular) and the scenario kinds each project holds:**
  | project                                              | products | products_no_distribution | scenario_kinds | done_runs_on_poisson_scenario | done_runs |
  |------------------------------------------------------|----------|--------------------------|----------------|-------------------------------|-----------|
  | Aumovio                                              | 6        | 6                        | poisson        | 17                            | 17        |
  | Demo — Control Unit Supply Network                   | 1        | 0                        | poisson        | 8                             | 8         |
  | Demo — Large Network (100 products, 1 000 suppliers) | 100      | 0                        |                | 0                             | 0         |
  | Demo — Large Network (100 products, 500 suppliers)   | 100      | 0                        | poisson        | 6                             | 6         |
  | Example — 1P/2M/3S                                   | 1        | 0                        | poisson        | 3                             | 3         |
  | Project AA - ver3                                    | 1        | 1                        | poisson        | 0                             | 0         |
  | Project AA - version 3                               | 1        | 1                        | poisson        | 44                            | 44        |
  | Project TRON - version 2                             | 17       | 17                       | poisson        | 6                             | 6         |
  | Test_MTS                                             | 1        | 1                        | poisson        | 80                            | 80        |
  | Test_Simulation                                      | 1        | 1                        | poisson        | 36                            | 36        |

### Audit 2026-09-29 · H — what `anon` can read: the browser's direct `.from()` reads against production's policies
<!-- at 2026-12-23T17:22:54.730Z -->


**(H1) SELECT policies on every table the browser reads by `.from()`, as production holds them:**
  | tbl                          | select_policies                                                                                                                                                               | anon_has_a_policy | anon_grant |
  |------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------|------------|
  | analysis_runs                | analysis_runs_select → PUBLIC                                                                                                                                                 | true              | true       |
  | bom_multi_level              | BOM Multi: modifiers only → PUBLIC · BOM Multi: organization access → PUBLIC · bom_multi_level_anon_read → authenticated+anon · bom_multi_level_auth_read → authenticated     | true              | true       |
  | bom_single_level             | BOM Single: modifiers only → PUBLIC · BOM Single: organization access → PUBLIC · bom_single_level_anon_read → authenticated+anon · bom_single_level_auth_read → authenticated | true              | true       |
  | customers                    | Customers: modifiers only → PUBLIC · Customers: organization access → PUBLIC · customers_anon_read → authenticated+anon · customers_auth_all → authenticated                  | true              | true       |
  | experiments                  | experiments_auth_all → authenticated                                                                                                                                          | false             | true       |
  | inbound_logistics            | Inbound: modifiers only → PUBLIC · Inbound: organization access → PUBLIC · inbound_logistics_anon_read → authenticated+anon · inbound_logistics_auth_read → authenticated     | true              | true       |
  | ingest_files                 | ingest_files: project access → authenticated                                                                                                                                  | false             | true       |
  | ingest_runs                  | ingest_runs: project access → authenticated                                                                                                                                   | false             | true       |
  | ingest_staged_rows           | ingest_staged_rows: project access → authenticated                                                                                                                            | false             | true       |
  | materials                    | materials_anon_read → authenticated+anon · materials_auth_all → authenticated                                                                                                 | true              | true       |
  | network_edges                | Network edges: project access view → PUBLIC                                                                                                                                   | true              | true       |
  | network_nodes                | Network nodes: project access view → PUBLIC                                                                                                                                   | true              | true       |
  | node_list                    | Node list: project access view → PUBLIC                                                                                                                                       | true              | true       |
  | outbound_logistics           | Outbound: modifiers only → PUBLIC · Outbound: organization access → PUBLIC · outbound_logistics_anon_read → authenticated+anon · outbound_logistics_auth_read → authenticated | true              | true       |
  | products                     | products_anon_read → authenticated+anon · products_auth_all → authenticated                                                                                                   | true              | true       |
  | projects                     | Projects: org-wide view → PUBLIC                                                                                                                                              | true              | true       |
  | recovery_playbooks           | playbooks_select_all_auth → authenticated                                                                                                                                     | false             | true       |
  | run_item_series              | run_item_series_anon_write → authenticated+anon · run_item_series_auth_all → authenticated                                                                                    | true              | true       |
  | scenario_templates           | Anyone authenticated can read system templates → authenticated                                                                                                                | false             | true       |
  | suppliers                    | suppliers_anon_read → authenticated+anon · suppliers_auth_all → authenticated                                                                                                 | true              | true       |
  | supply_chain_data            | Supply chain data: project access view → PUBLIC                                                                                                                               | true              | true       |
  | supply_chain_data_multi_tier | Supply chain data multi-tier: project access view → PUBLIC                                                                                                                    | true              | true       |

**(I1) completed runs whose scenario has since changed seed or schedule** — the workbook's `run_meta` sheet then contradicts its `reproducibility` sheet:
  | done_runs | runs_with_stamped_seed | live_seed_differs | live_schedule_differs | seed_zero_runs_as_42 |
  |-----------|------------------------|-------------------|-----------------------|----------------------|
  | 200       | 197                    | 0                 | 3                     | 0                    |

**(J1) lanes the critical-node analyser scored, per project:**
  | project           | lane_rows | scored | first_scored     | last_scored      | lanes_written    |
  |-------------------|-----------|--------|------------------|------------------|------------------|
  | Aumovio           | 2575      | 2575   | 2026-10-01 14:21 | 2026-10-01 14:21 | 2026-09-15 16:55 |
  | Project AA - ver3 | 501       | 16     | 2026-10-06 08:25 | 2026-10-06 08:25 | 2026-09-29 10:57 |
  | Test_Simulation   | 7         | 7      | 2026-09-28 11:12 | 2026-09-28 11:12 | 2026-09-22 21:32 |

**(F4b) for every project with a row off its own plant: each table's plant values:**
  | project           | project_plant | t                 | row_plant           | rows |
  |-------------------|---------------|-------------------|---------------------|------|
  | Project AA - ver3 | Plant AA      | bom_multi         | Plant AA Rocherfort | 396  |
  | Project AA - ver3 | Plant AA      | inbound           | Plant AA            | 16   |
  | Project AA - ver3 | Plant AA      | inbound           | Plant AA Rocherfort | 305  |
  | Project AA - ver3 | Plant AA      | multi_tier        | Plant AA            | 16   |
  | Project AA - ver3 | Plant AA      | multi_tier        | Plant AA Rocherfort | 702  |
  | Project AA - ver3 | Plant AA      | network_nodes     | Plant AA Rocherfort | 1385 |
  | Project AA - ver3 | Plant AA      | node_list         | Plant AA            | 16   |
  | Project AA - ver3 | Plant AA      | node_list         | Plant AA Rocherfort | 278  |
  | Project AA - ver3 | Plant AA      | outbound          | Plant AA Rocherfort | 1    |
  | Project AA - ver3 | Plant AA      | supply_chain_data | Plant AA            | 16   |
  | Project AA - ver3 | Plant AA      | supply_chain_data | Plant AA Rocherfort | 485  |

**(K1) the default fulfillment mode as the worker reads it (`projects.supply_chain_model`) and as the browser engine reads it (`policy_defaults.fulfillment_strategy`):**
  | project                                              | project_model | policy_strategy | products_without_mode | browser_runs | worker_runs |
  |------------------------------------------------------|---------------|-----------------|-----------------------|--------------|-------------|
  | Aumovio                                              | Make-To-Stock | make_to_stock   | 6                     | 0            | 17          |
  | Demo — Control Unit Supply Network                   | Make-To-Order | make_to_stock   | 0                     | 0            | 8           |
  | Demo — Large Network (100 products, 1 000 suppliers) | Make-To-Order | make_to_stock   | 0                     | 0            | 0           |
  | Demo — Large Network (100 products, 500 suppliers)   | Make-To-Order | make_to_stock   | 0                     | 0            | 6           |
  | Example — 1P/2M/3S                                   | Make-To-Order | make_to_stock   | 0                     | 0            | 3           |
  | Project AA - ver3                                    | Make-To-Order | make_to_stock   | 1                     | 0            | 0           |
  | Project AA - version 3                               | Make-To-Stock | make_to_stock   | 1                     | 0            | 44          |
  | Project TRON - version 2                             | Make-To-Order | make_to_stock   | 17                    | 0            | 6           |
  | Test_MTS                                             | Make-To-Stock | make_to_stock   | 1                     | 0            | 80          |
  | Test_Simulation                                      | Make-To-Order | make_to_stock   | 1                     | 0            | 36          |

**(K2) `network_nodes.prominence` NULL — the nodes whose Firm-level size and stats come from the page's own composite:**
  | project                                              | network_nodes | prominence_null |
  |------------------------------------------------------|---------------|-----------------|
  | Aumovio                                              | 810           | 0               |
  | Demo — Control Unit Supply Network                   | 41            | 41              |
  | Demo — Large Network (100 products, 1 000 suppliers) | 3101          | 3101            |
  | Demo — Large Network (100 products, 500 suppliers)   | 1551          | 0               |
  | Project AA - ver3                                    | 1385          | 0               |
  | Project AA - version 3                               | 1385          | 0               |

### Audit 2026-09-29 · L — the policy grid and the defaults cards: what is STORED, what the engine is SENT
<!-- at 2026-12-23T17:23:03.051Z -->


**(L1) the project defaults AS STORED — an empty cell is a key the page fills with the UI default and the engine reads with its own:**
  | project                                              | fulfil_keys | backorder_allowed | bo_cost | allocation | inv_keys | inv_type | ss_method     | ss_days | kappa | hold_pct | src_keys | src_strategy  | rec_keys | rec_response | prod_keys | fulfillment_strategy |
  |------------------------------------------------------|-------------|-------------------|---------|------------|----------|----------|---------------|---------|-------|----------|----------|---------------|----------|--------------|-----------|----------------------|
  | Aumovio                                              | 0           |                   |         |            | 21       | s_S      | fixed_days    | 7       |       | 0.18     | 16       | single        | 0        |              | 18        | make_to_stock        |
  | Demo — Control Unit Supply Network                   | 0           |                   |         |            | 0        |          |               |         |       |          | 0        |               | 0        |              | 0         | make_to_stock        |
  | Demo — Large Network (100 products, 1 000 suppliers) | 0           |                   |         |            | 0        |          |               |         |       |          | 0        |               | 0        |              | 0         | make_to_stock        |
  | Demo — Large Network (100 products, 500 suppliers)   | 0           |                   |         |            | 0        |          |               |         |       |          | 0        |               | 0        |              | 0         | make_to_stock        |
  | Example — 1P/2M/3S                                   | 0           |                   |         |            | 0        |          |               |         |       |          | 0        |               | 0        |              | 0         | make_to_stock        |
  | Project AA - ver3                                    | 0           |                   |         |            | 16       | s_S      | service_level | 14      |       | 0.18     | 15       | dual_sourcing | 0        |              | 17        | make_to_stock        |
  | Project AA - version 3                               | 12          | true              | 2       | priority   | 22       | min_max  | fixed_days    | 7       | 8     | 0.2      | 16       | single        | 8        | []           | 18        | make_to_stock        |
  | Project TRON - version 2                             | 12          | false             | 2       | priority   | 22       | min_max  | fixed_days    | 0       | 8     | 0.2      | 16       | single        | 8        | []           | 18        | make_to_stock        |
  | Test_MTS                                             | 12          | true              | 2       | priority   | 22       | min_max  | fixed_days    | 7       | 8     | 0.2      | 16       | single        | 8        | []           | 18        | make_to_stock        |
  | Test_Simulation                                      | 12          | true              | 2       | priority   | 22       | rop      | fixed_days    | 7       | 8     | 0.2      | 16       | single        | 8        | []           | 18        | make_to_stock        |

**(L2) every stored override, by scope / family / key:**
  | scope | family      | key                     | key_shape | overrides | projects |
  |-------|-------------|-------------------------|-----------|-----------|----------|
  | node  | demand      | priority_tier           | a::b      | 1         | 1        |
  | node  | demand      | row_demand_distribution | a::b      | 7         | 2        |
  | node  | demand      | row_demand_mean         | a::b      | 7         | 2        |
  | node  | demand      | row_demand_variation    | a::b      | 6         | 1        |
  | node  | fulfillment | backorder_allowed       | a::b      | 176       | 2        |
  | node  | fulfillment | max_backorder_days      | a::b      | 175       | 2        |
  | node  | fulfillment | price                   | a::b      | 1         | 1        |
  | node  | fulfillment | primary_source          | a::b      | 28        | 7        |
  | node  | fulfillment | sourcing_firm           | a::b      | 26        | 5        |
  | node  | inventory   | basis                   | a::b      | 3         | 1        |
  | node  | inventory   | coverage_weeks          | a::b      | 1         | 1        |
  | node  | inventory   | holding_cost_pct        | a::b      | 661       | 3        |
  | node  | inventory   | order_up_to             | a::b      | 677       | 4        |
  | node  | inventory   | reorder_point           | a::b      | 674       | 3        |
  | node  | inventory   | review_period_days      | a::b      | 6         | 2        |
  | node  | inventory   | rop_q_quantity          | a::b      | 7         | 2        |
  | node  | inventory   | safety_stock_days       | a::b      | 339       | 2        |
  | node  | inventory   | type                    | a::b      | 697       | 5        |
  | node  | production  | capacity_units_per_day  | a::b      | 6         | 1        |
  | node  | production  | fg_base_stock           | a::b      | 7         | 2        |
  | node  | production  | fg_policy               | a::b      | 1         | 1        |
  | node  | production  | fg_reorder_point        | a::b      | 1         | 1        |
  | node  | production  | fulfillment_mode        | a::b      | 1         | 1        |
  | node  | production  | prod_lead_time_cv       | a::b      | 1         | 1        |
  | node  | production  | prod_lead_time_dist     | a::b      | 1         | 1        |
  | node  | production  | prod_lead_time_weeks    | a::b      | 1         | 1        |
  | node  | production  | production_capacity     | a::b      | 9         | 4        |
  | node  | sourcing    | capacity_per_week       | a::b      | 7         | 2        |
  | node  | sourcing    | material_price          | a::b      | 299       | 2        |
  | node  | sourcing    | primary_source          | a::b      | 4710      | 9        |

**(L3) the policy snapshot each project's last completed run was SENT:**
  | project                                            | run_date   | has_version | snap_backorder | snap_fulfil_keys | snap_inv_keys | snap_overrides |
  |----------------------------------------------------|------------|-------------|----------------|------------------|---------------|----------------|
  | Aumovio                                            | 2026-10-27 | true        | true           | 12               | 22            | 742            |
  | Demo — Control Unit Supply Network                 | 2026-12-03 | true        | true           | 12               | 22            | 13             |
  | Demo — Large Network (100 products, 500 suppliers) | 2026-11-12 | true        | true           | 12               | 22            | 174            |
  | Example — 1P/2M/3S                                 | 2026-07-12 | true        |                | 0                | 0             | 7              |
  | Project AA - version 3                             | 2026-11-10 | true        | true           | 12               | 22            | 613            |
  | Project TRON - version 2                           | 2026-10-28 | true        | false          | 12               | 22            | 652            |
  | Test_MTS                                           | 2026-11-10 | true        | true           | 12               | 22            | 10             |
  | Test_Simulation                                    | 2026-10-20 | true        | true           | 12               | 22            | 10             |

### Across EVERY project — what one project cannot tell you
<!-- at 2026-12-23T17:23:07.231Z -->

**`inbound_logistics`** — natural key `project_id + plant_name + supplier_id, material_id`:
  | rows | projects | rows_the_unique_index_would_reject |
  |------|----------|------------------------------------|
  | 7787 | 10       | 0                                  |

**`outbound_logistics`** — natural key `project_id + plant_name + customer_id, product_id`:
  | rows | projects | rows_the_unique_index_would_reject |
  |------|----------|------------------------------------|
  | 396  | 10       | 0                                  |

**`bom_single_level`** — natural key `project_id + plant_name + product_id, material_id`:
  | rows | projects | rows_the_unique_index_would_reject |
  |------|----------|------------------------------------|
  | 2807 | 5        | 0                                  |

**`bom_multi_level`** — natural key `project_id + plant_name + material_id, higher_level_component_id, level`:
  | rows  | projects | rows_the_unique_index_would_reject |
  |-------|----------|------------------------------------|
  | 10525 | 5        | 0                                  |

**`tier2_suppliers`** (described in WP 3.2) — natural key `project_id + plant_name + supplier_id, upstream_supplier_id, material_id`:
  | rows | projects | rows_the_unique_index_would_reject |
  |------|----------|------------------------------------|
  | 0    | 0        | 0                                  |

**`tier3_suppliers`** (described in WP 3.2) — natural key `project_id + plant_name + supplier_id, upstream_supplier_id, material_id`:
  | rows | projects | rows_the_unique_index_would_reject |
  |------|----------|------------------------------------|
  | 0    | 0        | 0                                  |

**`multi_tier_supply_chain`** (described in WP 3.2) — natural key `project_id + plant_name + from_firm_id, to_firm_id`:
  | rows | projects | rows_the_unique_index_would_reject |
  |------|----------|------------------------------------|
  | 0    | 0        | 0                                  |


  | level_0 | level_negative | min_level | total |
  |---------|----------------|-----------|-------|
  | 4       | 0              | 0         | 10525 |
  | rows_with_untrimmed_or_blank_ids |
  |----------------------------------|
  | 0                                |

  | null_volume | null_lead_time | null_price | total |
  |-------------|----------------|------------|-------|
  | 344         | 166            | 46         | 7787  |

- **1** unrecognized `time_unit` token(s) database-wide, each silently read as weekly.
  | time_unit | rows |
  |-----------|------|
  | <null>    | 32   |

**Which rows are actually unresolved** — D29's text branch cannot be removed while any `org_uuid_missing` row exists:
  (no rows)

**D1's surviving damage.** WP 0.1 closed the WRITE path; it did not clean what the path had already written:
  | distinct_targets | rows |
  |------------------|------|
  | 338              | 338  |

### The migration fence — did the database change under this report?
<!-- at 2026-12-23T17:23:26.176Z -->

  | end | version | applied |
  |-----|---------|---------|
  | before | 20261221000001 | 418 |
  | after  | 20261221000001 | 418 |
- **Unmoved at `20261221000001`.** No migration was applied between the first
  probe and the last, so every count in this report is of one schema.

_272 statements, all `SELECT`._

### GATE — this run FAILS
<!-- at 2026-12-23T17:23:26.176Z -->

- (2) a run whose project has a start but which carries no calendar: 1 — the insert stamp or the backfill missed runs (§4 D318).

_The report above is complete; the run exits non-zero so the workflow is red._
