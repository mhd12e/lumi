import { Controller, Get, Delete, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ComplianceService } from './compliance.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Compliance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('compliance')
export class ComplianceController {
  constructor(private readonly compliance: ComplianceService) {}

  @Get('students/:id/export')
  @ApiOperation({ summary: 'Export all data for a student (GDPR/FERPA)' })
  exportData(@Param('id') id: string, @Request() req: any) {
    return this.compliance.exportStudentData(id, req.user.sub);
  }

  @Delete('students/:id')
  @ApiOperation({ summary: 'Delete all student data (right to erasure)' })
  deleteData(@Param('id') id: string, @Request() req: any) {
    return this.compliance.deleteStudentData(id, req.user.sub);
  }
}
