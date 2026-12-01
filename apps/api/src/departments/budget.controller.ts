import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { AuthCtx, Authenticated, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { BudgetService } from './budget.service';

@Controller()
export class BudgetController {
  constructor(private readonly budget: BudgetService) {}

  @RequirePermission('repo.read')
  @Get('departments/:id/budgets')
  budgets(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.budget.listBudgets(ctx, id);
  }

  @RequirePermission('dept.manage')
  @Put('departments/:id/budgets/:year')
  setBudget(@Auth() ctx: AuthCtx, @Param('id') id: string, @Param('year') year: string, @Body() body: any) {
    return this.budget.setYearBudget(ctx, id, year, body?.amount);
  }

  @RequirePermission('dept.manage')
  @Delete('departments/:id/budgets/:year')
  clearBudget(@Auth() ctx: AuthCtx, @Param('id') id: string, @Param('year') year: string) {
    return this.budget.clearYearBudget(ctx, id, year);
  }

  @RequirePermission('repo.read')
  @Get('budget/overview')
  overview(@Auth() ctx: AuthCtx, @Query('year') year?: string) {
    return this.budget.overview(ctx, year);
  }

  @RequirePermission('repo.read')
  @Get('budget/period')
  period(@Auth() ctx: AuthCtx, @Query('from') from?: string, @Query('to') to?: string) {
    return this.budget.periodOverview(ctx, from, to);
  }

  @RequirePermission('repo.read')
  @Get('budget/report')
  async report(@Auth() ctx: AuthCtx, @Res() res: Response, @Query('from') from?: string, @Query('to') to?: string, @Query('type') type?: string) {
    const out = await this.budget.report(ctx, from, to, type);
    res.setHeader('content-type', 'text/csv; charset=utf-8');
    res.setHeader('content-disposition', `attachment; filename="${out.filename}"`);
    res.send(out.csv);
  }

  @RequirePermission('repo.read')
  @Get('budget/timeline')
  timeline(@Auth() ctx: AuthCtx, @Query('year') year?: string, @Query('department') department?: string) {
    return this.budget.timeline(ctx, year, department);
  }

  @Authenticated()
  @Post('requests/:id/expenses')
  addExpense(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.budget.addExpense(ctx, id, body ?? {});
  }

  @Authenticated()
  @Delete('requests/:id/expenses/:expenseId')
  removeExpense(@Auth() ctx: AuthCtx, @Param('id') id: string, @Param('expenseId') expenseId: string) {
    return this.budget.removeExpense(ctx, id, expenseId);
  }

  @Authenticated()
  @Post('requests/:id/execution')
  @HttpCode(200)
  setExecution(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: any) {
    return this.budget.setExecution(ctx, id, body ?? {});
  }
}
