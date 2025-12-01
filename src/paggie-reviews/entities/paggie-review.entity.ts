import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('tb_paggie_reviews')
export class PaggieReview {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: false, type: 'text' })
  text: string;

  @Column({ nullable: false })
  reviewerName: string;

  @Column({ nullable: false })
  reviewerJob: string;
}
