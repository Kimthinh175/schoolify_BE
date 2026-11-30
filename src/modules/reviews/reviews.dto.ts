import { IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateOrUpdateReviewDto {
  @Type(() => Number)
  @IsInt({ message: 'Số sao đánh giá phải là số nguyên từ 1 đến 5.' })
  @Min(1, { message: 'Số sao đánh giá tối thiểu là 1.' })
  @Max(5, { message: 'Số sao đánh giá tối đa là 5.' })
  rating: number;

  @IsString({ message: 'Nội dung đánh giá phải là chuỗi ký tự.' })
  @MinLength(10, { message: 'Nội dung đánh giá cần ít nhất 10 ký tự.' })
  @MaxLength(800, { message: 'Nội dung đánh giá tối đa 800 ký tự.' })
  content: string;
}
