import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AdminController } from './admin/admin.controller';
import { ArchitectureController } from './architecture/architecture.controller';
import { ArchitectureService } from './architecture/architecture.service';
import { AuditService } from './audit/audit.service';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { SsoController } from './auth/sso.controller';
import { SsoService } from './auth/sso.service';
import { AuthGuard } from './common/auth.guard';
import { IdempotencyInterceptor } from './common/idempotency.interceptor';
import { RateLimiter } from './common/rate-limiter';
import { AppConfig, CONFIG, loadConfig } from './config';
import { DbService } from './db/db.service';
import { AssistantController } from './assistant/assistant.controller';
import { MetaController } from './meta/meta.controller';
import { MetaService } from './meta/meta.service';
import { AssistantService } from './assistant/assistant.service';
import { AiService } from './departments/ai.service';
import { BudgetController } from './departments/budget.controller';
import { BudgetService } from './departments/budget.service';
import { DashboardController } from './dashboard/dashboard.controller';
import { DashboardService } from './dashboard/dashboard.service';
import { DecisionsController } from './decisions/decisions.controller';
import { DecisionsService } from './decisions/decisions.service';
import { KpisController } from './kpis/kpis.controller';
import { KpisService } from './kpis/kpis.service';
import { DepartmentsController } from './departments/departments.controller';
import { DepartmentsService } from './departments/departments.service';
import { DiagramsController } from './diagrams/diagrams.controller';
import { DiagramsService } from './diagrams/diagrams.service';
import { AllExceptionsFilter } from './errors';
import { GovernanceController } from './governance/governance.controller';
import { GovernanceService } from './governance/governance.service';
import { LicensesController } from './licenses/licenses.controller';
import { LicensesService } from './licenses/licenses.service';
import { HealthController } from './health.controller';
import { MetamodelController } from './metamodel/metamodel.controller';
import { MetamodelService } from './metamodel/metamodel.service';
import { GapFixService } from './metamodel/gap-fix.service';
import { NotificationsService } from './notifications/notifications.service';
import { RepositoryOps } from './repository/repository-ops';
import { RepositoryController } from './repository/repository.controller';
import { RepositoryService } from './repository/repository.service';
import { RelationshipMapController } from './repository/relationship-map.controller';
import { SttService } from './smart-create/stt.service';
import { RelationshipMapService } from './repository/relationship-map.service';
import { SmartCreateController } from './smart-create/smart-create.controller';
import { InventoryController } from './inventory/inventory.controller';
import { InventoryService } from './inventory/inventory.service';
import { SmartCreateService } from './smart-create/smart-create.service';
import { SeedService } from './seed/seed.service';
import { BackupService } from './security/backup.service';
import { CryptoService } from './security/crypto.service';
import { IsolationService } from './security/isolation.service';
import { SchedulerService } from './security/scheduler.service';
import { WorkController } from './work/work.controller';
import { WorkService } from './work/work.service';

export function buildModule(config: AppConfig = loadConfig()) {
  @Module({
    controllers: [
      HealthController,
      AuthController,
      SsoController,
      AdminController,
      MetamodelController,
      RepositoryController,
      RelationshipMapController,
      DiagramsController,
      GovernanceController,
      WorkController,
      DepartmentsController,
      AssistantController,
      MetaController,
      BudgetController,
      LicensesController,
      DecisionsController,
      KpisController,
      DashboardController,
      ArchitectureController,
      SmartCreateController,
      InventoryController,
    ],
    providers: [
      { provide: CONFIG, useValue: config },
      DbService,
      CryptoService,
      RateLimiter,
      AuditService,
      AuthService,
      SsoService,
      MetamodelService,
      GapFixService,
      RepositoryOps,
      NotificationsService,
      GovernanceService,
      RepositoryService,
      RelationshipMapService,
      SttService,
      DiagramsService,
      WorkService,
      AiService,
      DepartmentsService,
      AssistantService,
      MetaService,
      BudgetService,
      LicensesService,
      DecisionsService,
      KpisService,
      DashboardService,
      ArchitectureService,
      SmartCreateService,
      InventoryService,
      BackupService,
      IsolationService,
      SchedulerService,
      SeedService,
      { provide: APP_GUARD, useClass: AuthGuard },
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      { provide: APP_FILTER, useClass: AllExceptionsFilter },
    ],
  })
  class AppModule {}
  return AppModule;
}
