import { Module, type DynamicModule } from '@nestjs/common';
import { ConfigModule, registerAs } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { Settings } from './config/settings.js';
import { CalculatorModule } from './modules/calculator/calculator.module.js';
import { ConfigurationController } from './modules/configuration/configuration.controller.js';
import { GradingScaleModule } from './modules/grading-scale/grading-scale.module.js';
import { HealthController } from './modules/health/health.controller.js';
import { VersionController } from './modules/version/version.controller.js';

export const REQUEST_LIMIT = 300;

@Module({
  imports: [
    CalculatorModule,
    GradingScaleModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: REQUEST_LIMIT }]),
  ],
  controllers: [ConfigurationController, HealthController, VersionController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {
  static configure(settings: Settings): DynamicModule {
    return {
      module: AppModule,
      imports: [ConfigModule.forRoot({
        isGlobal: true, ignoreEnvFile: true, skipProcessEnv: true,
        load: [registerAs('app', () => settings)],
      })],
    };
  }
}
