import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SunBrowserModule } from './sun-browser/sun-browser.module';

@Module({
  imports: [SunBrowserModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
